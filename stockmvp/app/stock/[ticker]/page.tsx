import { redirect } from 'next/navigation'

export default function StockIndexPage({ params }: { params: { ticker: string } }) {
  redirect(`/stock/${params.ticker.toUpperCase()}/summary`)
}
