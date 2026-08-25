import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from "typeorm";

export type EquipmentStatus = "normal" | "warning" | "fault" | "maintenance" | "scrapped";

@Entity()
export class Equipment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  code!: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  category?: string;

  @Column({ nullable: true })
  model?: string;

  @Column({ nullable: true })
  manufacturer?: string;

  @Column({ nullable: true })
  serialNumber?: string;

  @Column({ type: "date", nullable: true })
  purchaseDate?: Date;

  @Column({ type: "decimal", nullable: true })
  purchasePrice?: number;

  @Column({ nullable: true })
  location?: string;

  @Column({
    type: "enum",
    enum: ["normal", "warning", "fault", "maintenance", "scrapped"],
    default: "normal",
  })
  status!: EquipmentStatus;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ nullable: true })
  responsiblePerson?: string;

  @Column({ default: 0 })
  maintenanceCount!: number;

  @Column({ type: "date", nullable: true })
  lastMaintenanceDate?: Date;

  @Column({ type: "text", nullable: true })
  scrapReason?: string | null;

  @Column({ type: "timestamp", nullable: true })
  scrappedAt?: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
