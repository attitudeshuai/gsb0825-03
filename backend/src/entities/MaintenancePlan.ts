import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { Equipment } from "./Equipment";

export type MaintenanceType = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
export type MaintenanceStatus = "pending" | "in_progress" | "completed" | "cancelled";

@Entity()
export class MaintenancePlan {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  planNo!: string;

  @Column()
  name!: string;

  @Column()
  equipmentId!: number;

  @ManyToOne(() => Equipment)
  @JoinColumn({ name: "equipmentId" })
  equipment!: Equipment;

  @Column({
    type: "enum",
    enum: ["daily", "weekly", "monthly", "quarterly", "yearly"],
  })
  type!: MaintenanceType;

  @Column({ type: "date" })
  planDate!: Date;

  @Column({ type: "date", nullable: true })
  actualDate?: Date;

  @Column({ default: false })
  recurring!: boolean;

  @Column({ nullable: true })
  parentId?: number | null;

  @ManyToOne(() => MaintenancePlan, { nullable: true })
  @JoinColumn({ name: "parentId" })
  parent?: MaintenancePlan | null;

  @Column({ type: "timestamp", nullable: true })
  startedAt?: Date | null;

  @Column({ type: "timestamp", nullable: true })
  cancelledAt?: Date | null;

  @Column({ type: "text", nullable: true })
  cancelReason?: string | null;

  @Column({
    type: "enum",
    enum: ["pending", "in_progress", "completed", "cancelled"],
    default: "pending",
  })
  status!: MaintenanceStatus;

  @Column({ nullable: true })
  executor?: string;

  @Column({ type: "text", nullable: true })
  content?: string;

  @Column({ type: "text", nullable: true })
  remark?: string;

  @Column({ type: "text", nullable: true })
  result?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
