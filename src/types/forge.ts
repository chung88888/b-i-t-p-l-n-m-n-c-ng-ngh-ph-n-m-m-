export type Profile = { id:string; name:string; email:string; phone:string; role:'ADMIN'|'CUSTOMER'; disabled:boolean }
export type FlashSale = { price: number; startsAt: string; endsAt: string }
export type Product = {
  id:string; sku:string; name:string; grade:string; series:string; brand:string; category:string
  price:number; oldPrice:number|null; flashSale?: FlashSale | null; stock:number; images:string[]; model:string|null
  scale:string; height:number; difficulty:number; detail:number; hours:string
  description:string; accessories:string; rating:number; sold:number; active:boolean; preorder:boolean; createdAt:string
}
export type Line = { productId:string; quantity:number }
export type Coordinates = { latitude: number; longitude: number }
export type Address = {
  id: string; name: string; phone: string; city: string; address: string
  ward?: string | null; latitude?: number | null; longitude?: number | null
}
export const deliveryMethods = ['STANDARD', 'EXPRESS', 'PICKUP'] as const
export type DeliveryMethod = typeof deliveryMethods[number]
export type PaymentMethod = 'COD' | 'BANK'
export type ReturnStatus = 'NONE' | 'REQUESTED' | 'APPROVED' | 'REJECTED'
export const deliveryLabels = { STANDARD: 'Tiêu chuẩn', EXPRESS: 'Giao nhanh', PICKUP: 'Nhận tại cửa hàng' } satisfies Record<DeliveryMethod, string>
export const returnLabels = { NONE: '', REQUESTED: 'Đã yêu cầu trả hàng', APPROVED: 'Đã duyệt trả hàng', REJECTED: 'Đã từ chối trả hàng' } satisfies Record<ReturnStatus, string>
export type Shipping = Omit<Address,'id'> & {email:string; note:string}
export const statuses = ['Chờ xác nhận','Đã xác nhận','Đang đóng gói','Đang giao hàng','Hoàn thành','Đã hủy'] as const
export type Order = Shipping & {
  id:string; createdAt:string; status:typeof statuses[number]; total:number; discount:number; shipping:number
  method:PaymentMethod; paymentStatus:'PENDING'|'PAID'|'CANCELLED'; deliveryMethod:DeliveryMethod
  returnStatus:ReturnStatus; refundedAmount:number; canCancel:boolean; canReturn:boolean
  events:{status:typeof statuses[number]; returnStatus:ReturnStatus|null; createdAt:string}[]
  items:(Line & {price:number;name:string})[]
}
export type Entry = {productId:string; status:'Đã sở hữu'|'Đang lắp ráp'|'Đã hoàn thành'; progress:number; note:string; price:number}
export type Review = { id:string; productId:string; name:string; rating:number; body:string; visible:boolean; photoUrl?: string | null }
export type Article = { id:string; title:string; body:string; type:'guide'|'news' }
export type Banner = { id:string; title:string; image:string; href:string }
export type Coupon = { id:string; code:string; percent:number; active:boolean }
export type Category = {id:string; name:string}
export type Snapshot = {
  products:Product[]; categories:Category[]; articles:Article[]; banners:Banner[]; reviews:Review[]
  user:Profile|null; cart:Line[]; wishlist:string[]; collection:Entry[]; addresses:Address[]; orders:Order[]
  customers:Profile[]; coupons:Coupon[]
  accountOrders?: Order[]; loyaltyPoints?: number; restockSubscriptions?: string[]
  pickupAddress?: string | null; geocodingEnabled?: boolean
}
export function shippingFee(subtotal:number){
  return subtotal >= 1500000 || subtotal === 0 ? 0 : 30000
}

