import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { Equipment } from "./Equipment";
import { User } from "./User";

export type RepairStatus = "pending" | "assigned" | "in_progress" | "completed" | "cancelled";
export type UrgencyLevel = "low" | "medium" | "high" | "critical";

@Entity()
export class RepairRequest {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  requestNo!: string;

  @Column()
  title!: string;

  @Column()
  equipmentId!: number;

  @ManyToOne(() => Equipment)
  @JoinColumn({ name: "equipmentId" })
  equipment!: Equipment;

  @Column()
  reporterId!: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: "reporterId" })
  reporter!: User;

  @Column({ nullable: true })
  assigneeId?: number;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: "assigneeId" })
  assignee?: User;

  @Column({
    type: "enum",
    enum: ["low", "medium", "high", "critical"],
    default: "medium",
  })
  urgency!: UrgencyLevel;

  @Column({
    type: "enum",
    enum: ["pending", "assigned", "in_progress", "completed", "cancelled"],
    default: "pending",
  })
  status!: RepairStatus;

  @Column({ type: "text" })
  description!: string;

  @Column({ type: "text", nullable: true })
  solution?: string;

  @Column({ type: "timestamp", nullable: true })
  startedAt?: Date | null;

  @Column({ type: "date", nullable: true })
  completedAt?: Date;

  @Column({ type: "timestamp", nullable: true })
  cancelledAt?: Date | null;

  @Column({ type: "text", nullable: true })
  cancelReason?: string | null;

  @Column({ type: "decimal", nullable: true })
  cost?: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
