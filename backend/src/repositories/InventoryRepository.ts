/**
 * InventoryRepository — stock ke operations.
 *
 * ── Overselling kaise rukti hai ──
 * Socho ek book ki sirf 1 copy bachi hai aur 2 customers ek hi second mein order karte hain.
 * Agar hum pehle "stock padho" phir "stock ghatao" karein, to dono ko 1 copy dikhegi aur
 * dono ka order ban jayega. Galat.
 *
 * Isliye hum check aur update ko EK hi SQL statement mein karte hain:
 *
 *   UPDATE inventory SET quantity_reserved = quantity_reserved + 1
 *   WHERE book_id = ... AND quantity_on_hand - quantity_reserved >= 1
 *
 * PostgreSQL ek row par ek time mein ek hi UPDATE chalne deta hai. Pehla customer row
 * update kar deta hai; doosre ka WHERE ab false ho jata hai, 0 rows update hoti hain,
 * aur hum use "out of stock" bata dete hain. Ise "conditional update" kehte hain.
 *
 * Yahan raw SQL isliye hai kyunki Prisma ke normal queries do columns ka hisaab
 * (on_hand - reserved) WHERE mein nahi likh sakte. `$executeRaw` values ko parameters
 * ke roop mein bhejta hai, isliye SQL injection ka khatra nahi.
 */
import type { Db } from "../config/prisma";
import type { Inventory, MovementType } from "../generated/prisma/client";

export interface MovementData {
  bookId: string;
  movementType: MovementType;
  quantityChange: number;
  referenceType?: string | null;
  referenceId?: string | null;
  note?: string | null;
  createdBy?: string | null;
}

export interface LowStockRow {
  bookId: string;
  title: string;
  authorName: string;
  quantityOnHand: number;
  quantityReserved: number;
  reorderLevel: number;
}

export class InventoryRepository {
  constructor(private readonly db: Db) {}

  findByBookId(bookId: string, db: Db = this.db): Promise<Inventory | null> {
    return db.inventory.findUnique({ where: { bookId } });
  }

  createForBook(bookId: string, quantityOnHand: number, reorderLevel: number, db: Db = this.db) {
    return db.inventory.create({ data: { bookId, quantityOnHand, reorderLevel } });
  }

  setReorderLevel(bookId: string, reorderLevel: number, db: Db = this.db) {
    return db.inventory.update({ where: { bookId }, data: { reorderLevel } });
  }

  /** Checkout: `quantity` copies reserve karo, agar utni available hain. true = ho gaya. */
  async reserve(bookId: string, quantity: number, db: Db): Promise<boolean> {
    const updated = await db.$executeRaw`
      UPDATE inventory
      SET quantity_reserved = quantity_reserved + ${quantity}, updated_at = now()
      WHERE book_id = ${bookId}::uuid
        AND quantity_on_hand - quantity_reserved >= ${quantity}`;
    return updated === 1;
  }

  /** Order cancel/expire (confirm hone se pehle): reservation wapas free karo. */
  async releaseReservation(bookId: string, quantity: number, db: Db): Promise<boolean> {
    const updated = await db.$executeRaw`
      UPDATE inventory
      SET quantity_reserved = quantity_reserved - ${quantity}, updated_at = now()
      WHERE book_id = ${bookId}::uuid
        AND quantity_reserved >= ${quantity}`;
    return updated === 1;
  }

  /** Order confirm: reserved copies ab sach mein bik gayi — on_hand aur reserved dono ghatao. */
  async commitSale(bookId: string, quantity: number, db: Db): Promise<boolean> {
    const updated = await db.$executeRaw`
      UPDATE inventory
      SET quantity_on_hand = quantity_on_hand - ${quantity},
          quantity_reserved = quantity_reserved - ${quantity},
          updated_at = now()
      WHERE book_id = ${bookId}::uuid
        AND quantity_reserved >= ${quantity}
        AND quantity_on_hand >= ${quantity}`;
    return updated === 1;
  }

  /**
   * on_hand ko `change` se badlo (+ ya -). Stock kabhi reserved se neeche nahi ja sakta,
   * kyunki reserved copies kisi customer ke order ke liye rakhi hain.
   */
  async adjustOnHand(bookId: string, change: number, db: Db): Promise<boolean> {
    const updated = await db.$executeRaw`
      UPDATE inventory
      SET quantity_on_hand = quantity_on_hand + ${change}, updated_at = now()
      WHERE book_id = ${bookId}::uuid
        AND quantity_on_hand + ${change} >= quantity_reserved`;
    return updated === 1;
  }

  addMovement(data: MovementData, db: Db = this.db) {
    return db.inventoryMovement.create({ data });
  }

  listMovements(bookId: string, limit: number) {
    return this.db.inventoryMovement.findMany({
      where: { bookId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { actor: { select: { fullName: true } } },
    });
  }

  /** ACTIVE books jinka available stock reorder level par ya usse neeche hai. */
  findLowStock(limit: number): Promise<LowStockRow[]> {
    return this.db.$queryRaw<LowStockRow[]>`
      SELECT b.id AS "bookId", b.title, b.author_name AS "authorName",
             i.quantity_on_hand AS "quantityOnHand",
             i.quantity_reserved AS "quantityReserved",
             i.reorder_level AS "reorderLevel"
      FROM inventory i
      JOIN books b ON b.id = i.book_id
      WHERE b.status = 'ACTIVE'
        AND i.quantity_on_hand - i.quantity_reserved <= i.reorder_level
      ORDER BY (i.quantity_on_hand - i.quantity_reserved) ASC, b.title ASC
      LIMIT ${limit}`;
  }

  async countStockAlerts(): Promise<{ lowStock: number; outOfStock: number }> {
    const rows = await this.db.$queryRaw<{ lowStock: bigint; outOfStock: bigint }[]>`
      SELECT
        COUNT(*) FILTER (WHERE i.quantity_on_hand - i.quantity_reserved <= i.reorder_level
                           AND i.quantity_on_hand - i.quantity_reserved > 0) AS "lowStock",
        COUNT(*) FILTER (WHERE i.quantity_on_hand - i.quantity_reserved <= 0) AS "outOfStock"
      FROM inventory i
      JOIN books b ON b.id = i.book_id
      WHERE b.status = 'ACTIVE'`;
    const row = rows[0];
    return { lowStock: Number(row?.lowStock ?? 0), outOfStock: Number(row?.outOfStock ?? 0) };
  }
}
