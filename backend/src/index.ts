import "reflect-metadata";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import { AppDataSource } from "./data-source";
import { User } from "./entities/User";
import { Equipment } from "./entities/Equipment";
import authRoutes from "./routes/auth";
import equipmentRoutes from "./routes/equipment";
import maintenanceRoutes, { rolloverDuePlans } from "./routes/maintenance";
import repairRoutes from "./routes/repair";
import userRoutes from "./routes/users";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "设备维保系统后端服务运行正常" });
});

app.use("/api/auth", authRoutes);
app.use("/api/equipment", equipmentRoutes);
app.use("/api/maintenance", maintenanceRoutes);
app.use("/api/repair", repairRoutes);
app.use("/api/users", userRoutes);

const initializeData = async () => {
  const userRepository = AppDataSource.getRepository(User);
  const adminUser = await userRepository.findOne({ where: { username: "admin" } });

  if (!adminUser) {
    const hashedPassword = await bcrypt.hash("123456", 10);
    const admin = userRepository.create({
      username: "admin",
      password: hashedPassword,
      name: "系统管理员",
      role: "admin",
      email: "admin@example.com",
      phone: "13800138000",
    });
    await userRepository.save(admin);
    console.log("默认管理员账号已创建: admin / 123456");

    const technician = userRepository.create({
      username: "tech01",
      password: hashedPassword,
      name: "张技师",
      role: "technician",
      email: "tech01@example.com",
      phone: "13800138001",
    });
    await userRepository.save(technician);
    console.log("默认技师账号已创建: tech01 / 123456");
  }

  const equipmentRepository = AppDataSource.getRepository(Equipment);
  const equipmentCount = await equipmentRepository.count();
  
  if (equipmentCount === 0) {
    const demoEquipments = [
      { code: "EQ001", name: "数控车床", category: "生产设备", model: "CK6140", manufacturer: "沈阳机床厂", location: "A车间", status: "normal", responsiblePerson: "张三" },
      { code: "EQ002", name: "铣床", category: "生产设备", model: "X5032", manufacturer: "北京第一机床厂", location: "A车间", status: "normal", responsiblePerson: "李四" },
      { code: "EQ003", name: "磨床", category: "生产设备", model: "M7130", manufacturer: "杭州机床厂", location: "B车间", status: "warning", responsiblePerson: "王五" },
      { code: "EQ004", name: "钻床", category: "生产设备", model: "Z3050", manufacturer: "中捷友谊厂", location: "B车间", status: "normal", responsiblePerson: "赵六" },
      { code: "EQ005", name: "叉车", category: "搬运设备", model: "CPCD30", manufacturer: "合力叉车", location: "仓库", status: "maintenance", responsiblePerson: "钱七" },
    ];

    for (const eq of demoEquipments) {
      const equipment = equipmentRepository.create(eq as any);
      await equipmentRepository.save(equipment);
    }
    console.log("演示设备数据已创建");
  }
};

AppDataSource.initialize()
  .then(async () => {
    console.log("数据库连接成功");
    await initializeData();

    // 保养计划到期滚动：启动时触发一次，之后每小时检查一次
    const rollover = async () => {
      try {
        const generated = await rolloverDuePlans();
        if (generated > 0) {
          console.log(`到期滚动：新生成 ${generated} 期保养计划`);
        }
      } catch (error) {
        console.error("保养计划到期滚动失败:", error);
      }
    };
    await rollover();
    setInterval(rollover, 60 * 60 * 1000);

    app.listen(PORT, () => {
      console.log(`服务器运行在 http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("数据库连接失败:", error);
  });
