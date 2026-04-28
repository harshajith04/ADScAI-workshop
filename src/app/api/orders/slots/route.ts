import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/wrappers";
import { OrderService } from "@/lib/services/order";

export const GET = withAuth(async () => {
  const slots = await OrderService.pickupSlots();
  return NextResponse.json(slots);
});
