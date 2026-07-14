export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  imageUrl?: string; // Base64 compressed image
  userId: string;
  userName: string;
  createdAt: string;
  paymentMethod?: 'cash' | 'transfer';
  bankName?: string;
}

export interface DebtRecord {
  id: string;
  type: 'borrow' | 'pay';
  amount: number;
  date: string; // YYYY-MM-DD
  description: string;
  imageUrl?: string; // Base64 compressed proof
  createdBy?: string; // Name of staff who created this record
}

export interface Debtor {
  id: string;
  name: string;
  phone: string;
  totalDebt: number;
  remainingDebt: number;
  status: 'unpaid' | 'partially_paid' | 'paid';
  createdAt: string;
  userId: string;
  userName?: string; // Name of staff who added this debtor
  history: DebtRecord[];
}

export const INCOME_CATEGORIES = [
  'ຂາຍສິນຄ້າທົ່ວໄປ',
  'ຂາຍເຄື່ອງດື່ມ/ອາຫານ',
  'ຂາຍເຄື່ອງໃຊ້ໃນເຮືອນ',
  'ລາຍຮັບອື່ນໆ'
];

export const EXPENSE_CATEGORIES = [
  'ຊື້ເຄື່ອງເຂົ້າຮ້ານ',
  'ຄ່າໄຟຟ້າ',
  'ຄ່ານໍ້າ',
  'ຄ່າເຊົ່າຮ້ານ',
  'ຄ່າຈ້າງພະນັກງານ',
  'ຄ່າອິນເຕີເນັດ',
  'ລາຍຈ່າຍອື່ນໆ'
];
