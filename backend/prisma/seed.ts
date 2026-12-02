import { PrismaClient, Role, RoomStatus, ContractStatus, InvoiceStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // 1. Tạo Chủ trọ và 2 Sinh viên ở ghép
  const landlord = await prisma.user.upsert({
    where: { email: 'landlord@rentflow.vn' },
    update: {},
    create: {
      email: 'landlord@rentflow.vn',
      password: 'hashed_password_placeholder',
      fullName: 'Nguyễn Chủ Trọ',
      phone: '0909000111',
      role: Role.LANDLORD,
    },
  });

  const tenant1 = await prisma.user.upsert({
    where: { email: 'tenant1@rentflow.vn' },
    update: {},
    create: {
      email: 'tenant1@rentflow.vn',
      password: 'hashed_password_placeholder',
      fullName: 'Trần Sinh Viên A',
      phone: '0909000222',
      role: Role.TENANT,
    },
  });

  const tenant2 = await prisma.user.upsert({
    where: { email: 'tenant2@rentflow.vn' },
    update: {},
    create: {
      email: 'tenant2@rentflow.vn',
      password: 'hashed_password_placeholder',
      fullName: 'Lê Sinh Viên B',
      phone: '0909000333',
      role: Role.TENANT,
    },
  });

  // 2. Cập nhật hoặc tạo phòng P101
  const room = await prisma.room.upsert({
    where: { code: 'P101' },
    update: { status: RoomStatus.OCCUPIED },
    create: {
      code: 'P101',
      price: 3500000,
      area: 20,
      status: RoomStatus.OCCUPIED,
    },
  });

  // 3. Tạo hoặc lấy Hợp đồng ACTIVE hiện có của P101
  let contract = await prisma.contract.findFirst({
    where: { roomId: room.id, status: ContractStatus.ACTIVE },
  });

  if (!contract) {
    contract = await prisma.contract.create({
      data: {
        roomId: room.id,
        startDate: new Date('2026-12-01'),
        endDate: new Date('2027-06-01'),
        deposit: 3500000,
        monthlyRent: room.price,
        electricRate: 3500,
        waterRate: 20000,
        status: ContractStatus.ACTIVE,
      },
    });
  }

  // 4. Gắn 2 sinh viên vào Hợp đồng (tenant1 đứng tên chính)
  await prisma.contractTenant.upsert({
    where: { contractId_tenantId: { contractId: contract.id, tenantId: tenant1.id } },
    update: {},
    create: { contractId: contract.id, tenantId: tenant1.id, isPrimary: true },
  });

  await prisma.contractTenant.upsert({
    where: { contractId_tenantId: { contractId: contract.id, tenantId: tenant2.id } },
    update: {},
    create: { contractId: contract.id, tenantId: tenant2.id, isPrimary: false },
  });

  // 5. Ghi chỉ số điện nước tháng 12/2026
  const reading = await prisma.utilityReading.upsert({
    where: { roomId_month_year: { roomId: room.id, month: 12, year: 2026 } },
    update: {},
    create: {
      roomId: room.id,
      month: 12,
      year: 2026,
      oldElectric: 100,
      newElectric: 150, // 50 kWh
      oldWater: 20,
      newWater: 25,     // 5 m3
    },
  });

  // 6. Tạo Hóa đơn chụp lại đơn giá từ Hợp đồng
  const electricUsage = reading.newElectric - reading.oldElectric;
  const waterUsage = reading.newWater - reading.oldWater;
  const electricFee = electricUsage * contract.electricRate;
  const waterFee = waterUsage * contract.waterRate;
  const otherFee = 100000;

  await prisma.invoice.upsert({
    where: { contractId_month_year: { contractId: contract.id, month: 12, year: 2026 } },
    update: {},
    create: {
      contractId: contract.id,
      month: 12,
      year: 2026,
      roomFee: contract.monthlyRent,
      electricUnitPrice: contract.electricRate,
      waterUnitPrice: contract.waterRate,
      electricFee,
      waterFee,
      otherFee,
      totalAmount: contract.monthlyRent + electricFee + waterFee + otherFee,
      status: InvoiceStatus.UNPAID,
    },
  });

  // 7. Tạo 1 yêu cầu sửa chữa (nếu chưa có)
  const existingReq = await prisma.maintenanceRequest.findFirst({
    where: { roomId: room.id, title: 'Bóng đèn nhà vệ sinh bị chập chờn' },
  });

  if (!existingReq) {
    await prisma.maintenanceRequest.create({
      data: {
        roomId: room.id,
        tenantId: tenant2.id, // Bạn ở ghép vẫn gửi báo hỏng được
        title: 'Bóng đèn nhà vệ sinh bị chập chờn',
        description: 'Bật công tắc khoảng 5 giây mới sáng, cần thay bóng mới.',
      },
    });
  }

  console.log('Seed thành công:', {
    landlord: landlord.email,
    room: room.code,
    tenants: [tenant1.fullName, tenant2.fullName],
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });