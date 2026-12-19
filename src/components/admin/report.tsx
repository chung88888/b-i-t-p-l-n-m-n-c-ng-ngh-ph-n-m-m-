import {getAdminReport,getReportOptions,metricLabels,moneyMetrics} from '@/services/admin-portal/report-data'
import {reportQuery,presets,buckets} from '@/services/admin-portal/report-period'
import {labels,metrics,tables} from '@/services/admin-portal/report-tables'
import {Graph,Print} from './graph'
import {AdminHeading} from '@/features/admin'
import s from './portal.module.css'

export async function AdminReportView({title,query}:{title:string;query:Record<string,string>}){
 const result=reportQuery.safeParse(Object.fromEntries(Object.entries(query).filter(([,v])=>v)))
 const f=result.success?result.data:reportQuery.parse({})
 const [r,options]=await Promise.all([getAdminReport(f),getReportOptions()])
 const href='/api/admin/resources/reports/export?'+new URLSearchParams(f)+'&format='
 const stamp=new Date(r.generatedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})
 return <div className={s.stack}>
 <AdminHeading title={title} description={r.period.from+' → '+r.period.through+' · Kỳ trước '+r.previousPeriod.from+' → '+r.previousPeriod.through+' · Cập nhật '+stamp+' (GMT+7)'}/>
 {!result.success&&<p role="alert" className={s.error}>Bộ lọc không hợp lệ. Đang hiển thị 30 ngày qua. Khoảng tùy chỉnh cần đủ hai ngày và tối đa 5 năm.</p>}
 <form className={s.filters}>
 {Object.entries({preset:presets,bucket:buckets}).map(([name,list])=><label key={name}>{name==='preset'?'Kỳ báo cáo':'Nhóm theo'}<select name={name} defaultValue={f[name as 'preset'|'bucket']}>{Object.entries(list).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>)}
 <label>Từ ngày<input type="date" name="from" defaultValue={f.from}/></label><label>Đến ngày<input type="date" name="to" defaultValue={f.to}/></label>
 {(['category','grade','series'] as const).map(k=><label key={k}>{labels[k]}<select name={k} defaultValue={f[k]}><option value="">Tất cả</option>{options[k].map(o=><option key={o.name}>{o.name}</option>)}</select></label>)}
 <button className={s.primary}>Áp dụng</button></form>
 <div className={s.controls}><a className={s.button} href={href+'csv'}>CSV</a><a className={s.button} href={href+'xlsx'}>Excel</a><Print/></div>
 <div className={s.metrics}>{metrics.map(k=><div key={k} className={s.card}><small>{metricLabels[k]}</small><strong>{r.metrics[k]?.toLocaleString('vi-VN')??'Chưa đủ dữ liệu'}{moneyMetrics.includes(k)&&r.metrics[k]!=null?' ₫':''}</strong></div>)}</div>
 <section className={s.card}><h2>Doanh thu thuần · VNĐ</h2><Graph data={r.timeline.map((p,i)=>({name:p.name,net:p.net,prior:r.previous.timeline[i]?.net}))}/><p>Đơn hoàn thành đã thanh toán theo ngày tạo, trừ ưu đãi và hoàn tiền, không gồm phí giao hàng. Tồn kho tính tại thời điểm xem.</p></section>
 <div className={s.breakdowns}>{tables(r).map(t=>{
 const max=t.rows.reduce((m,[,v])=>Math.max(m,Math.abs(v??0)),1)
 return <section key={t.title} className={s.card}><h2>{t.title}</h2>{!t.rows.length&&<p>Chưa có dữ liệu</p>}
 <div className={s.rank}>{t.rows.map(([name,v],i)=><div key={i}><span>{name}</span><b>{v===null?'Thiếu giá vốn':v.toLocaleString('vi-VN')+' '+t.unit}</b><i style={{width:Math.abs(v??0)/max*100+'%'}}/></div>)}</div></section>
 })}</div></div>
}
