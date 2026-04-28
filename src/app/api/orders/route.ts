import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/wrappers";
import { OrderService } from "@/lib/services/order";

export const GET = withAuth(async (_req, ctx) => {
  const orders = await OrderService.listForUser(ctx.userId);
  return NextResponse.json(orders);
});

export const POST = withAuth(async (req, ctx) => {
  const body = await req.json();

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return NextResponse.json({ error: "items required" }, { status: 400 });
  }
  if (typeof body.pickupAt !== "string") {
    return NextResponse.json({ error: "pickupAt required" }, { status: 400 });
  }

  let order;
  try {
    order = await OrderService.create({
      userId: ctx.userId,
      items: body.items,
      notes: body.notes,
      pickupAt: body.pickupAt,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "invalid request" },
      { status: 400 },
    );
  }

  return NextResponse.json(order, { status: 201 });
});
