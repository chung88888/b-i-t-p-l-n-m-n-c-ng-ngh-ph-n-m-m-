import {sections} from '@/components/admin/navigation'
import {adminError,adminJson,privateHeaders,requireAdmin} from '@/services/admin-portal/access'
import {getResource,listQuery,exportLimit,type Cell} from '@/services/admin-portal/resources'
import {reportQuery} from '@/services/admin-portal/report-period'
import {getAdminReport,metricLabels} from '@/services/admin-portal/report-data'
import {tables,metrics} from '@/services/admin-portal/report-tables'

function csvCell(cell:Cell){
  const str=String(cell??'')
  const prefix=typeof cell==='string' && /^\s*[=+@-]/.test(str)?"'":''
  return '"'+prefix+str.replaceAll('"','""')+'"'
}
export async function GET(req:Request,{params}:{params:Promise<{section:string}>}){
 try{
  await requireAdmin()
  const {section}=await params
  const {format,ids,...query}=Object.fromEntries(new URL(req.url).searchParams)
  if(format!=='csv'&&format!=='xlsx')return adminJson({error:'Sai định dạng'},400)
  const rows:Cell[][]=[['GUNDAM FORGE',section],['Xuất lúc (UTC)',new Date().toISOString()]]
  if(section==='reports'){
    const result=reportQuery.safeParse(query)
    if(!result.success)return adminJson({error:'Sai bộ lọc'},400)
    const r=await getAdminReport(result.data)
    rows.push(...Object.entries(r.filters),[r.period.from,r.period.through],['Chỉ số','Giá trị'])
    for(const k of metrics)rows.push([metricLabels[k],r.metrics[k]])
    rows.push([],['Thời gian','Thuần','Kỳ trước','Giá vốn','Lợi nhuận'])
    r.timeline.forEach((p,i)=>rows.push([p.name,p.net,r.previous.timeline[i]?.net??null,p.cost,p.profit]))
    for(const table of tables(r)){
      rows.push([],[table.title,table.unit])
      for(const row of table.rows)rows.push([...row])
    }
  }else{
    const key=section==='flash-sales'?section:sections.find(k=>k===section)
    const result=listQuery.safeParse(query)
    if(!key||!result.success)return adminJson({error:'Sai danh sách'},400)
    const list=await getResource(key,result.data,ids?ids.split(','):[])
    if(list.count>exportLimit)return adminJson({error:'Vui lòng lọc tối đa 10.000 dòng'},422)
    rows.push(['Tìm kiếm',result.data.q,'Bộ lọc',result.data.filter],list.columns)
    for(const row of list.rows)rows.push(row.cells)
  }
  const headers={...privateHeaders,'Content-Disposition':'attachment; filename="forge-'+section+'.'+format+'"'}
  if(format==='csv')return new Response('\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n'),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8'}})
  const {Workbook}=await import('exceljs')
  const book=new Workbook()
  const sheet=book.addWorksheet('Forge')
  sheet.addRows(rows)
  sheet.columns.forEach(column=>{column.width=28})
  sheet.getRow(1).font={bold:true}
  return new Response(new Uint8Array(await book.xlsx.writeBuffer()),{headers:{...headers,'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}})
 }catch(error){return adminError(error)}
}
