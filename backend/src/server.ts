import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {PrismaClient} from '@prisma/client';

const app = express();
const prisma = new PrismaClient();

app.use(cors());

app.use(express.json())// doc du lieu JSON  tu body gui len

//API 1: lay danh sach phong 
app.get('/api/rooms',async(_req,res) =>{
  const rooms = await prisma.room.findMany();
  res.json(rooms);
})

// API 2: Tạo phòng mới (bản thô chưa có phòng thủ)
app.post('/api/rooms', async (req, res) => {
  try {
    const { code, price, area } = req.body;

    // 1. Chặn dữ liệu rác ngay tại server
    if (!code || typeof price !== 'number' || price <= 0 || typeof area !== 'number' || area <= 0) {
      return res.status(400).json({ message: 'Mã phòng, giá và diện tích phải hợp lệ và lớn hơn 0' });
    }

    // 2. Lưu xuống Neon
    const newRoom = await prisma.room.create({
      data: { code: String(code).trim(), price, area },
    });

    res.status(201).json(newRoom);
  } catch (err: any) {
    // 3. Dịch lỗi trùng mã phòng của Prisma thành phản hồi lịch sự
    if (err?.code === 'P2002') {
      return res.status(409).json({ message: 'Mã phòng này đã tồn tại' });
    }
    console.error(err);
    res.status(500).json({ message: 'Lỗi hệ thống' });
  }
});

app.listen(5000,()=>{
  console.log('Server chay tai http://localhost:5000')
})