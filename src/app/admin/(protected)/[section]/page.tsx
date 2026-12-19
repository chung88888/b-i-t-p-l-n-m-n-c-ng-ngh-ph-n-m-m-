import {notFound} from 'next/navigation'
import {Admin, AdminSettings} from '@/features/admin'
import {sections,adminTitle} from '@/components/admin/navigation'
import {AdminReportView} from '@/components/admin/report'
import {adminPageUser} from '@/services/admin-portal/access'

export default async function Portal({params,searchParams}:{params:Promise<{section:string}>,searchParams:Promise<Record<string,string>>}){
  const user=await adminPageUser()
  const {section}=await params
  const query=await searchParams
  if(section==='settings') return <AdminSettings user={user}/>
  if(section==='reports'||section==='analytics') return <AdminReportView title={adminTitle('/admin/'+section)} query={query}/>
  const key=sections.find(k=>k===section)
  if(!key) notFound()
  return <Admin section={key==='promotions' && query.tab==='flash'?'flash-sales':key} query={query}/>
}
