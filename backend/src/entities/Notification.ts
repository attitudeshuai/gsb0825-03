import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from "typeorm";

export type NotificationType = "maintenance_due" | "maintenance_overdue" | "repair_overdue" | "system";

@Entity()
export class Notification {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  title!: string;

  @Column({ type: "text" })
  content!: string;

  @Column({
    type: "enum",
    enum: ["maintenance_due", "maintenance_overdue", "repair_overdue", "system"],
    default: "system",
  })
  type!: NotificationType;

  @Column({ nullable: true })
  relatedId?: number;

  @Column({ nullable: true })
  relatedType?: string;

  @Column({ default: false })
  isRead!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
