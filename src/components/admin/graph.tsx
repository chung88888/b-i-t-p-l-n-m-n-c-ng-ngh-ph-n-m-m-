'use client'
import {LineChart,Line,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer,Legend} from 'recharts'
import s from './portal.module.css'
export function Print(){return <button className={s.button} onClick={()=>window.print()}>In / PDF</button>}
export function Graph({data}:{data:{name:string;net:number;prior?:number}[]}){
 return <div style={{height:300,minWidth:0}}><ResponsiveContainer width="100%" height="100%" initialDimension={{width:640,height:300}}>
 <LineChart data={data} margin={{top:12,right:24,bottom:4,left:8}}>
 <CartesianGrid vertical={false} stroke="var(--line)"/><XAxis dataKey="name" minTickGap={40} fontSize={11} stroke="currentColor"/>
 <YAxis tickFormatter={v=>Number(v).toLocaleString('vi-VN',{notation:'compact'})} stroke="currentColor" fontSize={11}/>
 <Tooltip contentStyle={{background:'var(--panel)'}} formatter={v=>Number(v).toLocaleString('vi-VN')+' ₫'}/><Legend/>
 <Line dataKey="prior" stroke="#8595ae" strokeDasharray="5 4" name="Kỳ trước" isAnimationActive={false}/>
 <Line dataKey="net" stroke="#e63946" strokeWidth={3} name="Doanh thu thuần" isAnimationActive={false}/>
 </LineChart></ResponsiveContainer></div>
}
