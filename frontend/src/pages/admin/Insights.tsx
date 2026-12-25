import { useSearchParams } from 'react-router-dom'
import AdminLayout from '../../components/admin/AdminLayout'
import InsightsReport from '../../components/insights/InsightsReport'
import RangeSwitch from '../../components/insights/RangeSwitch'
import { RANGES } from '../../components/insights/format'
import { usePageTitle } from '../../hooks/usePageTitle'

export default function AdminInsights() {
  usePageTitle('Insights')
  const [params, setParams] = useSearchParams()
  const asked = Number(params.get('days'))
  const days = RANGES.some((r) => r.days === asked) ? asked : 7
  // In the URL, so a refresh or a shared link keeps the period.
  const setDays = (next: number) => setParams((p) => { p.set('days', String(next)); return p }, { replace: true, preventScrollReset: true })

  return (
    <AdminLayout title="Insights" actions={<RangeSwitch days={days} onChange={setDays} />}>
      <InsightsReport days={days} onRange={setDays} />
    </AdminLayout>
  )
}
