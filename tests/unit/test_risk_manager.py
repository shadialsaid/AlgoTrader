"""Unit tests for the RiskManager."""

from __future__ import annotations

from decimal import Decimal

import pytest

from algotrader.risk.manager import RiskManager, RiskVeto, VetoReason
from algotrader.strategies.base import Signal, SignalType


def _long_signal(symbol: str = "BTC/USDT") -> Signal:
    return Signal(
        signal_type=SignalType.LONG,
        symbol=symbol,
        price=Decimal("30000"),
        stop_loss=Decimal("29550"),   # 450 stop
        take_profit=Decimal("30900"),
        confidence=0.8,
    )


def _short_signal(symbol: str = "BTC/USDT") -> Signal:
    return Signal(
        signal_type=SignalType.SHORT,
        symbol=symbol,
        price=Decimal("30000"),
        stop_loss=Decimal("30450"),
        take_profit=Decimal("29100"),
        confidence=0.8,
    )


class TestPositionSizing:
    def test_sized_order_returned_for_valid_signal(self, initial_balance: Decimal) -> None:
        rm = RiskManager(initial_balance)
        result = rm.validate_and_size(_long_signal(), Decimal("30000"))
        assert not isinstance(result, RiskVeto)
        assert result.quantity > Decimal("0")

    def test_quantity_respects_risk_per_trade(self, initial_balance: Decimal) -> None:
        rm = RiskManager(initial_balance)
        result = rm.validate_and_size(_long_signal(), Decimal("30000"))
        assert not isinstance(result, RiskVeto)
        # risk = qty * stop_distance ≈ balance * risk_per_trade
        risk_amount = result.quantity * Decimal("450")
        expected = initial_balance * Decimal("0.01")
        assert abs(risk_amount - expected) < Decimal("1")  # within $1

    def test_no_stop_loss_vetoed(self, initial_balance: Decimal) -> None:
        rm = RiskManager(initial_balance)
        sig = Signal(
            signal_type=SignalType.LONG,
            symbol="BTC/USDT",
            price=Decimal("30000"),
            stop_loss=None,
            confidence=0.8,
        )
        result = rm.validate_and_size(sig, Decimal("30000"))
        assert isinstance(result, RiskVeto)
        assert result.reason == VetoReason.NO_STOP_LOSS


class TestCircuitBreakers:
    def test_daily_loss_limit_triggers_veto(self) -> None:
        rm = RiskManager(Decimal("10000"))
        # Simulate 6% daily loss (limit is 5%)
        rm.update_balance(Decimal("9400"))
        result = rm.validate_and_size(_long_signal(), Decimal("30000"))
        assert isinstance(result, RiskVeto)
        assert result.reason == VetoReason.DAILY_LOSS_LIMIT

    def test_drawdown_limit_triggers_veto(self) -> None:
        rm = RiskManager(Decimal("10000"))
        # Establish peak at 12000, then drop 20% (limit is 15%)
        rm.update_balance(Decimal("12000"))
        rm.update_balance(Decimal("9600"))   # 20% drawdown from 12000
        result = rm.validate_and_size(_long_signal(), Decimal("30000"))
        assert isinstance(result, RiskVeto)
        assert result.reason == VetoReason.DRAWDOWN_LIMIT

    def test_max_open_positions_vetoed(self, initial_balance: Decimal) -> None:
        from algotrader.config import settings
        rm = RiskManager(initial_balance)
        # Fill up to max_open_positions
        for i in range(settings.max_open_positions):
            sig = _long_signal(f"COIN{i}/USDT")
            sized = rm.validate_and_size(sig, Decimal("100"))
            assert not isinstance(sized, RiskVeto)
            rm.register_position(sized)

        # Next entry should be vetoed
        result = rm.validate_and_size(_long_signal("EXTRA/USDT"), Decimal("30000"))
        assert isinstance(result, RiskVeto)
        assert result.reason == VetoReason.MAX_POSITIONS


class TestStopAndTP:
    def test_stop_loss_long(self, initial_balance: Decimal) -> None:
        rm = RiskManager(initial_balance)
        sized = rm.validate_and_size(_long_signal(), Decimal("30000"))
        assert not isinstance(sized, RiskVeto)
        rm.register_position(sized)
        # Price drops to stop
        exit_type = rm.check_stop_or_tp("BTC/USDT", Decimal("29000"))
        assert exit_type == SignalType.CLOSE_LONG

    def test_take_profit_long(self, initial_balance: Decimal) -> None:
        rm = RiskManager(initial_balance)
        sized = rm.validate_and_size(_long_signal(), Decimal("30000"))
        assert not isinstance(sized, RiskVeto)
        rm.register_position(sized)
        exit_type = rm.check_stop_or_tp("BTC/USDT", Decimal("31000"))
        assert exit_type == SignalType.CLOSE_LONG

    def test_stop_loss_short(self, initial_balance: Decimal) -> None:
        rm = RiskManager(initial_balance)
        sized = rm.validate_and_size(_short_signal(), Decimal("30000"))
        assert not isinstance(sized, RiskVeto)
        rm.register_position(sized)
        exit_type = rm.check_stop_or_tp("BTC/USDT", Decimal("31000"))
        assert exit_type == SignalType.CLOSE_SHORT

    def test_no_exit_within_range(self, initial_balance: Decimal) -> None:
        rm = RiskManager(initial_balance)
        sized = rm.validate_and_size(_long_signal(), Decimal("30000"))
        assert not isinstance(sized, RiskVeto)
        rm.register_position(sized)
        exit_type = rm.check_stop_or_tp("BTC/USDT", Decimal("30200"))
        assert exit_type is None


class TestTrailingStop:
    def test_trailing_stop_moves_up(self, initial_balance: Decimal) -> None:
        rm = RiskManager(initial_balance)
        sig = Signal(
            signal_type=SignalType.LONG,
            symbol="BTC/USDT",
            price=Decimal("30000"),
            stop_loss=Decimal("29000"),   # 1000-point stop → trailing triggers at 1R
            take_profit=Decimal("32000"),
            confidence=0.9,
        )
        sized = rm.validate_and_size(sig, Decimal("30000"))
        assert not isinstance(sized, RiskVeto)
        rm.register_position(sized)

        # Price rallies 1R (1000 points) — trailing stop should activate
        new_stop = rm.update_trailing_stops("BTC/USDT", Decimal("31100"))
        assert new_stop is not None
        assert new_stop > sig.stop_loss
