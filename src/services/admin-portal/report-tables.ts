import {metricLabels, type AdminReport} from './report-data'
import {orderStatuses} from '../mappers'
export const labels={category:'Danh mục',grade:'Grade',series:'Series',brand:'Thương hiệu',method:'Thanh toán',region:'Khu vực'}
export const metrics=Object.keys(metricLabels) as Array<keyof typeof metricLabels>
export function tables(r:AdminReport){
  type Data={name:string}[]
  function table<T extends Data>(title:string,data:T,unit:string,value:(item:T[number])=>number|null){
    return {title,unit,rows:data.map(item=>[item.name,value(item)] as const)}
  }
  return [
    table('Bán chạy',r.best,'SP',p=>p.units),table('Bán chậm',r.slow,'SP',p=>p.units),
    table('Trạng thái',r.statuses.map(s=>({...s,name:orderStatuses[s.name as keyof typeof orderStatuses]??s.name})),'đơn',s=>s.count),
    table('Chi tiêu theo khách',r.customers,'₫',s=>s.net),
    ...Object.entries(r.groups).map(([key,data])=>table('Doanh thu · '+labels[key as keyof typeof labels],data,'₫',s=>s.net)),
    table('Lợi nhuận theo sản phẩm',r.products,'₫',p=>p.profit),
    table('Sắp hết hàng',r.inventory.low,'SP',p=>p.stock),table('Hết hàng',r.inventory.out,'SP',p=>p.stock)
  ]
}
