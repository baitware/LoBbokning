// app/api/bookings/[id]/meta/route.ts
export const runtime = 'nodejs';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createErrorResponse, createSuccessResponse, parseDateString, createNoonISO, isSunday, sanitizeString, sanitizeOptionalString } from '@/lib/api-utils';

const createJsonResponse = (status: number, data: Record<string, any>) => NextResponse.json(data, { status });

export async function PATCH(req:NextRequest,{params}:{params:{id:string}}){
  try{
    const id = params.id;
    const b = await req.json().catch(()=>({}));
    const title = sanitizeString(b.title);
    const notesCustomer = b.notesCustomer?.toString() ?? '';
    const customerId = sanitizeString(b.customerId); // New: customer ID instead of individual fields
    const pickupDate = sanitizeString(b.pickupDate);
    const returnDate = sanitizeString(b.returnDate);
    const paymentMethod = ['CARD', 'INVOICE'].includes(b.paymentMethod) ? b.paymentMethod : undefined;

    const booking = await prisma.booking.findUnique({ where:{ id }, select:{ id:true, customerId:true } });
    if(!booking) return createJsonResponse(404,{ok:false,error:'booking-not-found'});

    const patch: Partial<{
      pickupAt: string;
      returnAt: string;
      title: string;
      notesCustomer: string | null;
      paymentMethod: 'CARD' | 'INVOICE';
      depositAmount: number | null;
      customerId: string; // New: allow updating customer
    }> = {};
    if(pickupDate){ if(isSunday(pickupDate)) return createJsonResponse(400,{ok:false,error:'pickup-on-sunday'}); patch.pickupAt=createNoonISO(pickupDate); }
    if(returnDate){ if(isSunday(returnDate)) return createJsonResponse(400,{ok:false,error:'return-on-sunday'}); patch.returnAt=createNoonISO(returnDate); }
    if(pickupDate && returnDate){ 
      const p=new Date(patch.pickupAt!), r=new Date(patch.returnAt!); 
      if(r<=p) return createJsonResponse(400,{ok:false,error:'return-before-pickup'}); 
    }
    if(title!=='') patch.title = title;
    if(b.notesCustomer!==undefined) patch.notesCustomer = notesCustomer || null;
    if(customerId) patch.customerId = customerId; // New: update customer link
    if(paymentMethod) {
      patch.paymentMethod = paymentMethod;
      
      // Calculate deposit for card payments
      if (paymentMethod === 'CARD') {
        // Get booking lines to calculate 1-day cost
        const bookingWithLines = await prisma.booking.findUnique({
          where: { id },
          include: {
            lines: {
              include: {
                product: {
                  select: {
                    defaultPrice: true,
                    studentPrice: true,
                    dealX: true,
                    dealPrice: true,
                    studentDealPrice: true
                  }
                },
                package: {
                  select: {
                    defaultPrice: true,
                    studentPrice: true,
                    dealX: true,
                    dealPrice: true,
                    studentDealPrice: true
                  }
                }
              }
            },
            customer: { select: { isStudent: true } }
          }
        });
        
        if (bookingWithLines) {
          const { computeLinePrice } = await import('@/lib/pricing');
          
          // Get customer info for deposit calculation
          const customerForDeposit = customerId ? 
            await prisma.customer.findUnique({ where: { id: customerId }, select: { isStudent: true } }) :
            bookingWithLines.customer;
          
          const isStudentBooking = !!customerForDeposit?.isStudent;
          
          const oneDayCost = bookingWithLines.lines.reduce((sum, line) => {
            const linePrice = computeLinePrice({
              qty: line.qty,
              isStudent: isStudentBooking,
              product: line.product ? {
                defaultPrice: line.product.defaultPrice,
                studentPrice: line.product.studentPrice,
                dealX: line.product.dealX,
                dealPrice: line.product.dealPrice,
                studentDealPrice: line.product.studentDealPrice
              } : undefined,
              pkg: line.package ? {
                defaultPrice: line.package.defaultPrice,
                studentPrice: line.package.studentPrice,
                dealX: line.package.dealX,
                dealPrice: line.package.dealPrice,
                studentDealPrice: line.package.studentDealPrice
              } : undefined
            });
            return sum + linePrice;
          }, 0);
          
          patch.depositAmount = Math.round(oneDayCost * 100); // Convert to cents
        }
      } else {
        patch.depositAmount = null; // Clear deposit for invoice payments
      }
    }

    // Update the booking
    if(Object.keys(patch).length>0){ 
      await prisma.booking.update({ where:{ id }, data: patch }); 
      
      // Update customer stats if customer was changed
      if (patch.customerId) {
        const { updateCustomerStats } = await import('@/lib/customer-utils');
        
        // Update stats for the new customer
        await updateCustomerStats(patch.customerId);
        
        // Update stats for the old customer if different
        if (booking.customerId && booking.customerId !== patch.customerId) {
          await updateCustomerStats(booking.customerId);
        }
      }
    }
    
    return createJsonResponse(200,{ok:true});
  }catch(e:any){ console.error('PATCH /api/bookings/[id]/meta',e); return createJsonResponse(500,{ok:false,error:'server-error',detail:e?.message}); }
}

