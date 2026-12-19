import {AdminReportView} from '@/components/admin/report'
import {adminPageUser} from '@/services/admin-portal/access'

export default async function Overview({searchParams}:{searchParams:Promise<Record<string,string>>}){
  await adminPageUser()
  return <AdminReportView title="Tổng quan" query={await searchParams} />
}
