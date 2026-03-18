"""Performance reporter — prints rich tables and saves CSV equity curve."""

from __future__ import annotations

from pathlib import Path

from rich.console import Console
from rich.table import Table

from algotrader.backtest.results import BacktestResults

_console = Console()


class PerformanceReporter:
    """Render BacktestResults as a rich console report and optional CSV."""

    def __init__(self, results: BacktestResults) -> None:
        self._r = results

    def print_summary(self) -> None:
        r = self._r
        _console.print(f"\n[bold cyan]{'═' * 60}[/bold cyan]")
        _console.print(f"[bold]Strategy:[/bold] {r.strategy_name}   [bold]Symbol:[/bold] {r.symbol}")
        _console.print(f"[bold cyan]{'═' * 60}[/bold cyan]\n")

        table = Table(show_header=True, header_style="bold magenta")
        table.add_column("Metric", style="cyan", min_width=22)
        table.add_column("Value", justify="right")

        def _row(label: str, value: str, color: str = "white") -> None:
            table.add_row(label, f"[{color}]{value}[/{color}]")

        _row("Total Trades", str(r.total_trades))
        _row("Win Rate", f"{r.win_rate:.1%}", "green" if r.win_rate >= 0.5 else "red")
        _row("Profit Factor", f"{r.profit_factor:.2f}", "green" if r.profit_factor >= 1.5 else "yellow")
        _row("Expectancy / trade", f"${r.expectancy:.2f}", "green" if r.expectancy > 0 else "red")
        _row("Total Return", f"{r.total_return_pct:+.2f}%", "green" if r.total_return_pct > 0 else "red")
        _row("Max Drawdown", f"{r.max_drawdown_pct:.2f}%", "red" if r.max_drawdown_pct > 15 else "yellow")
        _row("Sharpe Ratio", f"{r.sharpe_ratio:.2f}", "green" if r.sharpe_ratio >= 1.0 else "yellow")
        _row("Avg Win", f"${r.avg_win:.2f}", "green")
        _row("Avg Loss", f"${r.avg_loss:.2f}", "red")
        _row(
            "Win/Loss Ratio",
            f"{abs(r.avg_win / r.avg_loss):.2f}" if r.avg_loss != 0 else "∞",
        )
        _row("SL Hit Rate", f"{r.stop_loss_rate:.1%}")
        _row("Initial Balance", f"${float(r.initial_balance):,.2f}")
        _row("Final Balance", f"${float(r.final_balance):,.2f}", "green" if r.final_balance > r.initial_balance else "red")

        _console.print(table)

    def print_trade_log(self, max_rows: int = 20) -> None:
        r = self._r
        table = Table(title=f"Trade Log (last {max_rows})", show_header=True, header_style="bold")
        for col in ["#", "Dir", "Entry Time", "Exit Time", "Entry $", "Exit $", "PnL", "Reason"]:
            table.add_column(col)

        for i, t in enumerate(r.trades[-max_rows:], start=max(1, len(r.trades) - max_rows + 1)):
            color = "green" if t.pnl > 0 else "red"
            table.add_row(
                str(i),
                t.direction,
                str(t.entry_time)[:16],
                str(t.exit_time)[:16],
                f"{float(t.entry_price):.4f}",
                f"{float(t.exit_price):.4f}",
                f"[{color}]{float(t.pnl):+.2f}[/{color}]",
                t.exit_reason,
            )
        _console.print(table)

    def save_equity_curve(self, path: str = "equity_curve.csv") -> None:
        if self._r.equity_curve.empty:
            _console.print("[yellow]No equity curve data to save.[/yellow]")
            return
        p = Path(path)
        self._r.equity_curve.to_csv(p)
        _console.print(f"Equity curve saved to [cyan]{p.resolve()}[/cyan]")
