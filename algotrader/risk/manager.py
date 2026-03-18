"""Risk Management Engine.

Responsibilities
----------------
1. Position sizing    — fixed-fractional risk (risk_per_trade % of equity)
2. Stop-loss guard    — rejects orders without a valid stop-loss
3. Daily loss circuit-breaker — halts trading if daily P&L < -max_daily_loss_pct
4. Drawdown circuit-breaker  — halts trading if peak-to-trough > max_drawdown_pct
5. Max open positions cap    — rejects new entries if too many positions open
6. Max position size cap     — caps a single position at max_position_pct of equity
7. Trailing stop management  — updates stop price once profit exceeds trigger_R

None of the strategies' signal generation code calls into this module —
it is the execution engine's responsibility to pass every proposed order
through RiskManager.validate_and_size() before placing it.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal
from enum import Enum, auto

from algotrader.config import settings
from algotrader.logger import logger
from algotrader.strategies.base import Signal, SignalType


class VetoReason(Enum):
    DAILY_LOSS_LIMIT = auto()
    DRAWDOWN_LIMIT = auto()
    MAX_POSITIONS = auto()
    NO_STOP_LOSS = auto()
    POSITION_TOO_LARGE = auto()
    ZERO_QUANTITY = auto()


@dataclass
class RiskVeto:
    reason: VetoReason
    message: str


@dataclass
class SizedOrder:
    """An order that has been validated and sized by RiskManager."""

    symbol: str
    signal_type: SignalType
    quantity: Decimal          # in base currency units
    entry_price: Decimal
    stop_loss: Decimal
    take_profit: Decimal
    confidence: float


@dataclass
class OpenPosition:
    symbol: str
    direction: SignalType       # LONG or SHORT
    entry_price: Decimal
    quantity: Decimal
    stop_loss: Decimal
    take_profit: Decimal
    entry_time: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    highest_price: Decimal = Decimal("0")   # for trailing stop
    lowest_price: Decimal = Decimal("999999999")


class RiskManager:
    """Stateful risk gate — one instance per running engine."""

    def __init__(self, initial_balance: Decimal) -> None:
        self._balance = initial_balance
        self._peak_balance = initial_balance
        self._daily_start_balance = initial_balance
        self._today = date.today()
        self._positions: dict[str, OpenPosition] = {}

    # ── Public interface ──────────────────────────────────────────────────────

    def update_balance(self, new_balance: Decimal) -> None:
        self._balance = new_balance
        if new_balance > self._peak_balance:
            self._peak_balance = new_balance

        today = date.today()
        if today != self._today:
            self._today = today
            self._daily_start_balance = new_balance

    def validate_and_size(
        self, signal: Signal, current_price: Decimal
    ) -> SizedOrder | RiskVeto:
        """Validate a signal and compute position size.

        Returns a SizedOrder ready to be sent to the broker, or a RiskVeto
        explaining why the trade was rejected.
        """
        if not signal.is_entry:
            # Exit signals are always allowed through risk (they reduce risk).
            return SizedOrder(
                symbol=signal.symbol,
                signal_type=signal.signal_type,
                quantity=Decimal("0"),     # execution engine fills from open position
                entry_price=current_price,
                stop_loss=Decimal("0"),
                take_profit=Decimal("0"),
                confidence=signal.confidence,
            )

        # 1. Circuit breakers
        if self._is_daily_loss_limit_hit():
            msg = (
                f"Daily loss limit hit: balance {self._balance:.2f} vs "
                f"daily start {self._daily_start_balance:.2f}"
            )
            logger.warning(f"RISK VETO — {msg}")
            return RiskVeto(VetoReason.DAILY_LOSS_LIMIT, msg)

        if self._is_drawdown_limit_hit():
            msg = (
                f"Max drawdown hit: peak {self._peak_balance:.2f}, "
                f"current {self._balance:.2f}"
            )
            logger.warning(f"RISK VETO — {msg}")
            return RiskVeto(VetoReason.DRAWDOWN_LIMIT, msg)

        # 2. Open position cap
        if len(self._positions) >= settings.max_open_positions:
            msg = f"Max open positions ({settings.max_open_positions}) reached"
            logger.warning(f"RISK VETO — {msg}")
            return RiskVeto(VetoReason.MAX_POSITIONS, msg)

        # 3. Require a stop-loss
        if signal.stop_loss is None:
            return RiskVeto(VetoReason.NO_STOP_LOSS, "Signal has no stop-loss price")

        # 4. Position sizing — fixed fractional
        risk_amount = self._balance * settings.risk_per_trade
        stop_distance = abs(current_price - signal.stop_loss)
        if stop_distance == Decimal("0"):
            return RiskVeto(VetoReason.NO_STOP_LOSS, "Stop distance is zero")

        quantity = risk_amount / stop_distance

        # 5. Cap at max position size
        max_qty = (self._balance * settings.max_position_pct) / current_price
        if quantity > max_qty:
            quantity = max_qty

        quantity = quantity.quantize(Decimal("0.00001"))
        if quantity <= Decimal("0"):
            return RiskVeto(VetoReason.ZERO_QUANTITY, "Computed quantity rounds to zero")

        take_profit = signal.take_profit or (
            current_price + abs(current_price - signal.stop_loss) * settings.take_profit_ratio
            if signal.signal_type == SignalType.LONG
            else current_price - abs(current_price - signal.stop_loss) * settings.take_profit_ratio
        )

        logger.info(
            f"SIZED {signal.signal_type.name} {signal.symbol}: "
            f"qty={quantity} entry={current_price} sl={signal.stop_loss} tp={take_profit} "
            f"risk=${risk_amount:.2f}"
        )
        return SizedOrder(
            symbol=signal.symbol,
            signal_type=signal.signal_type,
            quantity=quantity,
            entry_price=current_price,
            stop_loss=signal.stop_loss,
            take_profit=take_profit,
            confidence=signal.confidence,
        )

    def register_position(self, order: SizedOrder) -> None:
        pos = OpenPosition(
            symbol=order.symbol,
            direction=order.signal_type,
            entry_price=order.entry_price,
            quantity=order.quantity,
            stop_loss=order.stop_loss,
            take_profit=order.take_profit,
            highest_price=order.entry_price,
            lowest_price=order.entry_price,
        )
        self._positions[order.symbol] = pos
        logger.info(f"Position opened: {order.symbol} {order.signal_type.name} qty={order.quantity}")

    def close_position(self, symbol: str) -> OpenPosition | None:
        pos = self._positions.pop(symbol, None)
        if pos:
            logger.info(f"Position closed: {symbol}")
        return pos

    def update_trailing_stops(self, symbol: str, current_price: Decimal) -> Decimal | None:
        """Update trailing stop for symbol.  Returns new stop price if updated."""
        if not settings.trailing_stop_enabled:
            return None
        pos = self._positions.get(symbol)
        if pos is None:
            return None

        if pos.direction == SignalType.LONG:
            pos.highest_price = max(pos.highest_price, current_price)
            profit_r = (pos.highest_price - pos.entry_price) / max(
                abs(pos.entry_price - pos.stop_loss), Decimal("1e-8")
            )
            if profit_r >= settings.trailing_stop_trigger_r:
                trail_distance = pos.entry_price - pos.stop_loss
                new_stop = pos.highest_price - trail_distance
                if new_stop > pos.stop_loss:
                    pos.stop_loss = new_stop
                    return new_stop

        elif pos.direction == SignalType.SHORT:
            pos.lowest_price = min(pos.lowest_price, current_price)
            profit_r = (pos.entry_price - pos.lowest_price) / max(
                abs(pos.stop_loss - pos.entry_price), Decimal("1e-8")
            )
            if profit_r >= settings.trailing_stop_trigger_r:
                trail_distance = pos.stop_loss - pos.entry_price
                new_stop = pos.lowest_price + trail_distance
                if new_stop < pos.stop_loss:
                    pos.stop_loss = new_stop
                    return new_stop

        return None

    def check_stop_or_tp(self, symbol: str, current_price: Decimal) -> SignalType | None:
        """Return CLOSE signal type if price has hit stop or take-profit."""
        pos = self._positions.get(symbol)
        if pos is None:
            return None

        if pos.direction == SignalType.LONG:
            if current_price <= pos.stop_loss:
                logger.warning(f"STOP-LOSS hit for {symbol} LONG at {current_price}")
                return SignalType.CLOSE_LONG
            if current_price >= pos.take_profit:
                logger.info(f"TAKE-PROFIT hit for {symbol} LONG at {current_price}")
                return SignalType.CLOSE_LONG

        elif pos.direction == SignalType.SHORT:
            if current_price >= pos.stop_loss:
                logger.warning(f"STOP-LOSS hit for {symbol} SHORT at {current_price}")
                return SignalType.CLOSE_SHORT
            if current_price <= pos.take_profit:
                logger.info(f"TAKE-PROFIT hit for {symbol} SHORT at {current_price}")
                return SignalType.CLOSE_SHORT

        return None

    @property
    def open_positions(self) -> dict[str, OpenPosition]:
        return dict(self._positions)

    @property
    def balance(self) -> Decimal:
        return self._balance

    @property
    def drawdown_pct(self) -> Decimal:
        if self._peak_balance == Decimal("0"):
            return Decimal("0")
        return (self._peak_balance - self._balance) / self._peak_balance

    # ── Private helpers ───────────────────────────────────────────────────────

    def _is_daily_loss_limit_hit(self) -> bool:
        if self._daily_start_balance == Decimal("0"):
            return False
        daily_loss_pct = (self._daily_start_balance - self._balance) / self._daily_start_balance
        return daily_loss_pct >= settings.max_daily_loss_pct

    def _is_drawdown_limit_hit(self) -> bool:
        return self.drawdown_pct >= settings.max_drawdown_pct
