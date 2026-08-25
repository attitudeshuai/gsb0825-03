import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../data-source";
import { User } from "../entities/User";
import { authenticateToken, AuthRequest } from "../middleware/auth";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "maintenance-secret-key-2024";

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOne({ where: { username } });

    if (!user) {
      return res.status(401).json({ message: "用户名或密码错误" });
    }

    if (!user.isActive) {
      return res.status(401).json({ message: "账户已被禁用" });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ message: "用户名或密码错误" });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        phone: user.phone,
        email: user.email,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "登录失败", error });
  }
});

router.get("/profile", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOne({
      where: { id: req.user?.id },
      select: ["id", "username", "name", "role", "phone", "email", "createdAt"],
    });

    if (!user) {
      return res.status(404).json({ message: "用户不存在" });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "获取用户信息失败", error });
  }
});

router.post("/change-password", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOne({ where: { id: req.user?.id } });

    if (!user) {
      return res.status(404).json({ message: "用户不存在" });
    }

    const isValidPassword = await bcrypt.compare(oldPassword, user.password);
    if (!isValidPassword) {
      return res.status(400).json({ message: "原密码错误" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await userRepository.save(user);

    res.json({ message: "密码修改成功" });
  } catch (error) {
    res.status(500).json({ message: "密码修改失败", error });
  }
});

export default router;
