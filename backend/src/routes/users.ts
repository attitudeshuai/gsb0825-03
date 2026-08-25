import { Router } from "express";
import bcrypt from "bcryptjs";
import { AppDataSource } from "../data-source";
import { User } from "../entities/User";
import { authenticateToken, requireAdmin, AuthRequest } from "../middleware/auth";

const router = Router();

router.get("/", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, pageSize = 10, keyword = "", role = "" } = req.query;

    const userRepository = AppDataSource.getRepository(User);
    const queryBuilder = userRepository
      .createQueryBuilder("user")
      .select([
        "user.id",
        "user.username",
        "user.name",
        "user.role",
        "user.phone",
        "user.email",
        "user.isActive",
        "user.createdAt",
      ]);

    if (keyword) {
      queryBuilder.andWhere(
        "(user.username LIKE :keyword OR user.name LIKE :keyword)",
        { keyword: `%${keyword}%` }
      );
    }

    if (role) {
      queryBuilder.andWhere("user.role = :role", { role });
    }

    const [items, total] = await queryBuilder
      .orderBy("user.createdAt", "DESC")
      .skip((Number(page) - 1) * Number(pageSize))
      .take(Number(pageSize))
      .getManyAndCount();

    res.json({
      items,
      total,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  } catch (error) {
    res.status(500).json({ message: "获取用户列表失败", error });
  }
});

router.get("/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOne({
      where: { id: Number(req.params.id) },
      select: [
        "id",
        "username",
        "name",
        "role",
        "phone",
        "email",
        "isActive",
        "createdAt",
      ],
    });

    if (!user) {
      return res.status(404).json({ message: "用户不存在" });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "获取用户详情失败", error });
  }
});

router.post("/", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { username, password, name, role, phone, email } = req.body;

    const userRepository = AppDataSource.getRepository(User);
    
    const existingUser = await userRepository.findOne({ where: { username } });
    if (existingUser) {
      return res.status(400).json({ message: "用户名已存在" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = userRepository.create({
      username,
      password: hashedPassword,
      name,
      role,
      phone,
      email,
    });

    const result = await userRepository.save(user);
    const { password: _, ...userWithoutPassword } = result;
    res.status(201).json(userWithoutPassword);
  } catch (error) {
    res.status(500).json({ message: "创建用户失败", error });
  }
});

router.put("/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOne({
      where: { id: Number(req.params.id) },
    });

    if (!user) {
      return res.status(404).json({ message: "用户不存在" });
    }

    const { password, ...updateData } = req.body;
    
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }

    userRepository.merge(user, updateData);
    const result = await userRepository.save(user);
    const { password: _, ...userWithoutPassword } = result;
    res.json(userWithoutPassword);
  } catch (error) {
    res.status(500).json({ message: "更新用户失败", error });
  }
});

router.delete("/:id", authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    if (req.user?.id === Number(req.params.id)) {
      return res.status(400).json({ message: "不能删除自己" });
    }

    const userRepository = AppDataSource.getRepository(User);
    const result = await userRepository.delete(req.params.id);

    if (result.affected === 0) {
      return res.status(404).json({ message: "用户不存在" });
    }

    res.json({ message: "删除成功" });
  } catch (error) {
    res.status(500).json({ message: "删除用户失败", error });
  }
});

export default router;
