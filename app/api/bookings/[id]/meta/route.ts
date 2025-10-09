// app/api/bookings/[id]/meta/route.ts
export const runtime = 'nodejs';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const J = (s:number,p:any)=>NextResponse.json(p,{status:s});
const isSunday = (dateStr:string)=>{ const [y,m,d]=dateStr.split('-').map(Number); const dt=new Date(y,(m??1)-1,d??1); return dt.getDay()===0; };
const noonISO = (dateStr:string)=>{ const [y,m,d]=dateStr.split('-').map(Number); const dt=new Date(y,(m??1)-1,d??1,12,0,0,0); return dt.toISOString(); };

export async function PATCH(req:NextRequest,{params}:{params:{id:string}}){
  try{
    const id = params.id;
    const b = await req.json().catch(()=>({}));
    const title = (b.title??'').toString().trim();
    const notesCustomer = (b.notesCustomer??'').toString();
    const customerName = (b.customerName??'').toString().trim();
    const customerEmail = (b.customerEmail??'').toString().trim();
    const customerPhone = (b.customerPhone??'').toString().trim();
    const isStudent = typeof b.isStudent === 'boolean' ? b.isStudent : undefined; // ← NEW
    const pickupDate = (b.pickupDate??'').toString().trim();
    const returnDate = (b.returnDate??'').toString().trim();

    const booking = await prisma.booking.findUnique({ where:{ id }, select:{ id:true, customerId:true } });
    if(!booking) return J(404,{ok:false,error:'booking-not-found'});

    const patch:any = {};
    if(pickupDate){ if(isSunday(pickupDate)) return J(400,{ok:false,error:'pickup-on-sunday'}); patch.pickupAt=noonISO(pickupDate); }
    if(returnDate){ if(isSunday(returnDate)) return J(400,{ok:false,error:'return-on-sunday'}); patch.returnAt=noonISO(returnDate); }
    if(pickupDate && returnDate){ const p=new Date(patch.pickupAt), r=new Date(patch.returnAt); if(r<=p) return J(400,{ok:false,error:'return-before-pickup'}); }
    if(title!=='') patch.title = title;
    if(b.notesCustomer!==undefined) patch.notesCustomer = notesCustomer || null;

    if(booking.customerId && (customerName||customerEmail||customerPhone||isStudent!==undefined)){
      await prisma.customer.update({
        where:{ id:booking.customerId },
        data:{
          ...(customerName?{name:customerName}:{}) ,
          ...(customerEmail?{email:customerEmail}:{}) ,
          ...(customerPhone?{phone:customerPhone}:{}) ,
          ...(isStudent!==undefined?{isStudent}:{})
        }
      }).catch(()=>null);
    }
    if(Object.keys(patch).length>0){ await prisma.booking.update({ where:{ id }, data: patch }); }
    return J(200,{ok:true});
  }catch(e:any){ console.error('PATCH /api/bookings/[id]/meta',e); return J(500,{ok:false,error:'server-error',detail:e?.message}); }
}

