import { prisma } from "@/lib/prisma";

const SLOT_MINUTES = 15;
const SLOT_COUNT = 8;
const SLOT_CAPACITY = 8;

function roundToNextSlot(date: Date) {
  const next = new Date(date);
  next.setSeconds(0, 0);
  const minute = next.getMinutes();
  const remainder = minute % SLOT_MINUTES;
  next.setMinutes(minute + (remainder === 0 ? SLOT_MINUTES : SLOT_MINUTES - remainder));
  return next;
}

function formatSlot(d: Date) {
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export class OrderService {
  static async pickupSlots() {
    const start = roundToNextSlot(new Date());
    const slots = Array.from({ length: SLOT_COUNT }, (_, i) => {
      const slot = new Date(start.getTime() + i * SLOT_MINUTES * 60 * 1000);
      return {
        pickupAt: slot,
        label: formatSlot(slot),
      };
    });

    const counts = await Promise.all(
      slots.map((slot) =>
        prisma.order.count({
          where: { pickupAt: slot.pickupAt },
        }),
      ),
    );

    return slots.map((slot, idx) => {
      const used = counts[idx];
      return {
        ...slot,
        remaining: Math.max(0, SLOT_CAPACITY - used),
        full: used >= SLOT_CAPACITY,
      };
    });
  }

  static async listForUser(userId: string) {
    return prisma.order.findMany({
      where: { userId },
      include: { items: { include: { menuItem: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  static async create(args: {
    userId: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    notes?: string;
    pickupAt: string;
  }) {
    const { userId, items, notes, pickupAt } = args;
    const pickupDate = new Date(pickupAt);
    if (Number.isNaN(pickupDate.getTime())) {
      throw new Error("valid pickup time is required");
    }

    const menuItems = await prisma.menuItem.findMany({
      where: { id: { in: items.map((i) => i.menuItemId) }, available: true },
    });
    if (menuItems.length !== items.length) {
      throw new Error("one or more items are unavailable");
    }

    const slots = await this.pickupSlots();
    const selectedSlot = slots.find((slot) => slot.pickupAt.toISOString() === pickupDate.toISOString());
    if (!selectedSlot) {
      throw new Error("pickup slot is no longer available");
    }
    if (selectedSlot.full) {
      throw new Error("pickup slot is full, please choose another slot");
    }

    const totalCents = items.reduce((sum, item) => {
      const m = menuItems.find((mi) => mi.id === item.menuItemId);
      if (!m) return sum;
      return sum + m.priceCents * item.quantity;
    }, 0);

    return prisma.order.create({
      data: {
        userId,
        notes,
        totalCents,
        pickupAt: pickupDate,
        pickupSlot: selectedSlot.label,
        items: {
          create: items.map((item) => {
            const m = menuItems.find((mi) => mi.id === item.menuItemId);
            return {
              menuItemId: item.menuItemId,
              quantity: item.quantity,
              unitPriceCents: m?.priceCents ?? 0,
            };
          }),
        },
      },
      include: { items: { include: { menuItem: true } } },
    });
  }

  static async byId(id: string, userId: string) {
    return prisma.order.findFirst({
      where: { id, userId },
      include: { items: { include: { menuItem: true } } },
    });
  }

  static async updateStatus(id: string, userId: string, status: string) {
    const allowed = new Set(["pending", "ready", "picked_up"]);
    if (!allowed.has(status)) {
      throw new Error(`invalid status: ${status}`);
    }
    const order = await prisma.order.findFirst({ where: { id, userId } });
    if (!order) return null;
    return prisma.order.update({
      where: { id },
      data: { status },
      include: { items: { include: { menuItem: true } } },
    });
  }

  static async remove(id: string, userId: string) {
    const order = await prisma.order.findFirst({ where: { id, userId } });
    if (!order) return null;
    return prisma.order.delete({ where: { id } });
  }
}
