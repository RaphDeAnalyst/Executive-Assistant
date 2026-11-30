import { ParsedSheet, SheetCell } from '../types/brief';

export const SAMPLE_SALES_HEADERS = [
  'Date',
  'Time',
  'Receipt No',
  'Product',
  'Category',
  'Qty',
  'Amount',
  'Payment Status',
  'Channel',
  'Payment Method',
  'Unit Cost',
];

export const SAMPLE_STOCK_HEADERS = [
  'Product',
  'Category',
  'Stock on Hand',
  'Cost Price',
];

export const SAMPLE_STOCK_ROWS: SheetCell[][] = [
  ['iPhone 16 Pro Max 256GB', 'iPhones', 2, 1820000], // Low stock (2)
  ['iPhone 16 Pro 128GB', 'iPhones', 6, 1520000],
  ['iPhone 15 Pro Max 256GB', 'iPhones', 5, 1480000],
  ['iPhone 15 128GB', 'iPhones', 9, 1020000],
  ['iPhone 14 128GB', 'iPhones', 7, 830000],
  ['iPhone 13 128GB', 'iPhones', 11, 690000],
  ['Samsung Galaxy S24 Ultra 256GB', 'Samsung', 4, 1420000],
  ['Samsung Galaxy S24 128GB', 'Samsung', 6, 980000],
  ['Samsung Galaxy Z Flip 6 256GB', 'Samsung', 4, 1260000],
  ['Samsung Galaxy A55 5G 256GB', 'Samsung', 10, 520000],
  ['Samsung Galaxy A35 5G 128GB', 'Samsung', 8, 395000], // Slow mover (0 sales)
  ['MacBook Pro M3 14" 512GB', 'MacBooks', 4, 2450000],
  ['MacBook Air M3 13" 256GB', 'MacBooks', 1, 1680000], // Low stock (1)
  ['MacBook Air M2 13" 256GB', 'MacBooks', 5, 1340000],
  ['MacBook Pro M3 Pro 16" 512GB', 'MacBooks', 4, 3380000],
  ['AirPods Pro 2 (USB-C)', 'AirPods', 12, 295000],
  ['AirPods 4 (ANC)', 'AirPods', 9, 215000],
  ['AirPods Max (USB-C)', 'AirPods', 4, 780000],
  ['Apple 20W USB-C Power Adapter', 'Chargers', 0, 24000], // Out of stock (0)
  ['Anker 65W GaN Prime Charger', 'Chargers', 14, 52000],
];

// 60 sales rows across 14 days (2026-11-16 to 2026-11-29)
export const SAMPLE_SALES_ROWS: SheetCell[][] = [
  // Day 1: 2026-11-16
  ['2026-11-16', '09:42', 'INV-1001', 'iPhone 15 128GB', 'iPhones', 1, 1180000, 'Paid', 'Walk-in', 'Transfer', 1020000],
  ['2026-11-16', '11:15', 'INV-1002', 'AirPods Pro 2 (USB-C)', 'AirPods', 2, 730000, 'Paid', 'Instagram', 'Transfer', 295000],
  ['2026-11-16', '14:08', 'INV-1003', 'Apple 20W USB-C Power Adapter', 'Chargers', 3, 105000, 'Paid', 'Walk-in', 'Cash', 24000],
  ['2026-11-16', '16:50', 'INV-1004', 'Samsung Galaxy S24 128GB', 'Samsung', 1, 1140000, 'Paid', 'WhatsApp', 'Transfer', 980000],

  // Day 2: 2026-11-17
  ['2026-11-17', '10:12', 'INV-1005', 'MacBook Air M2 13" 256GB', 'MacBooks', 1, 1550000, 'Paid', 'Walk-in', 'Transfer', 1340000],
  ['2026-11-17', '13:30', 'INV-1006', 'iPhone 13 128GB', 'iPhones', 2, 1620000, 'Paid', 'Walk-in', 'POS', 690000],
  ['2026-11-17', '17:05', 'INV-1007', 'Anker 65W GaN Prime Charger', 'Chargers', 2, 144000, 'Paid', 'WhatsApp', 'Transfer', 52000],

  // Day 3: 2026-11-18
  ['18/11/2026', '10:45', 'INV-1008', 'iPhone 16 Pro 128GB', 'iPhones', 1, '₦1,750,000', 'Paid', 'Walk-in', 'Transfer', 1520000],
  ['18/11/2026', '12:20', 'INV-1009', 'AirPods 4 (ANC)', 'AirPods', 1, 265000, 'Paid', 'Instagram', 'Transfer', 215000],
  ['2026-11-18', '15:10', 'INV-1010', 'Samsung Galaxy A55 5G 256GB', 'Samsung', 1, 610000, 'Paid', 'Walk-in', 'POS', 520000],
  ['2026-11-18', '16:40', 'INV-1011', 'Apple 20W USB-C Power Adapter', 'Chargers', 2, 70000, 'Paid', 'Walk-in', 'Cash', 24000],

  // Day 4: 2026-11-19
  ['2026-11-19', '11:05', 'INV-1012', 'iPhone 15 Pro Max 256GB', 'iPhones', 1, 1720000, 'Paid', 'WhatsApp', 'Transfer', 1480000],
  ['2026-11-19', '14:18', 'INV-1013', 'MacBook Pro M3 14" 512GB', 'MacBooks', 1, 2850000, 'Paid', 'Walk-in', 'Transfer', 2450000],
  ['2026-11-19', '17:22', 'INV-1014', 'Anker 65W GaN Prime Charger', 'Chargers', 1, 72000, 'Paid', 'Walk-in', 'Cash', 52000],

  // Day 5: 2026-11-20
  ['2026-11-20', '09:55', 'INV-1015', 'iPhone 14 128GB', 'iPhones', 2, 1940000, 'Paid', 'Walk-in', 'Transfer', 830000],
  ['2026-11-20', '12:40', 'INV-1016', 'Samsung Galaxy S24 Ultra 256GB', 'Samsung', 1, 1650000, 'Paid', 'Instagram', 'Transfer', 1420000],
  ['2026-11-20', '15:02', 'INV-1017', 'AirPods Max (USB-C)', 'AirPods', 1, 920000, 'Paid', 'Walk-in', 'POS', 780000],
  ['2026-11-20', '18:10', 'INV-1018', 'Apple 20W USB-C Power Adapter', 'Chargers', 4, 140000, 'Paid', 'Walk-in', 'Cash', 24000],

  // Day 6: 2026-11-21
  ['2026-11-21', '10:30', 'INV-1019', 'iPhone 16 Pro Max 256GB', 'iPhones', 1, 2120000, 'Paid', 'Walk-in', 'Transfer', 1820000],
  ['2026-11-21', '13:15', 'INV-1020', 'AirPods Pro 2 (USB-C)', 'AirPods', 2, 730000, 'Paid', 'WhatsApp', 'Transfer', 295000],
  ['2026-11-21', '15:45', 'INV-1021', 'Samsung Galaxy Z Flip 6 256GB', 'Samsung', 1, 1460000, 'Paid', 'Walk-in', 'POS', 1260000],
  ['2026-11-21', '17:55', 'INV-1022', 'iPhone 15 128GB', 'iPhones', 1, 1180000, 'Paid', 'Instagram', 'Transfer', 1020000],

  // Day 7: 2026-11-22 (Same weekday last week as 29 Nov)
  ['2026-11-22', '12:10', 'INV-1023', 'MacBook Air M3 13" 256GB', 'MacBooks', 1, 1950000, 'Paid', 'Walk-in', 'Transfer', 1680000],
  ['2026-11-22', '14:25', 'INV-1024', 'iPhone 13 128GB', 'iPhones', 1, 810000, 'Paid', 'Walk-in', 'Cash', 690000],
  ['2026-11-22', '16:00', 'INV-1025', 'Apple 20W USB-C Power Adapter', 'Chargers', 2, 70000, 'Paid', 'WhatsApp', 'Transfer', 24000],
  ['2026-11-22', '17:35', 'INV-1026', 'AirPods 4 (ANC)', 'AirPods', 1, 265000, 'Paid', 'Walk-in', 'POS', 215000],

  // Day 8: 2026-11-23
  ['2026-11-23', '10:20', 'INV-1027', 'iPhone 16 Pro 128GB', 'iPhones', 1, 1750000, 'Paid', 'WhatsApp', 'Transfer', 1520000],
  ['2026-11-23', '13:45', 'INV-1028', 'Samsung Galaxy S24 128GB', 'Samsung', 1, 1140000, 'Paid', 'Walk-in', 'Transfer', 980000],
  ['2026-11-23', '16:15', 'INV-1029', 'Anker 65W GaN Prime Charger', 'Chargers', 3, 216000, 'Paid', 'Instagram', 'Transfer', 52000],

  // Day 9: 2026-11-24
  ['2026-11-24', '11:00', 'INV-1030', 'MacBook Pro M3 Pro 16" 512GB', 'MacBooks', 1, 3890000, 'Paid', 'Walk-in', 'Transfer', 3380000],
  ['2026-11-24', '14:12', 'INV-1031', 'iPhone 15 Pro Max 256GB', 'iPhones', 1, 1720000, 'Paid', 'Walk-in', 'POS', 1480000],
  ['2026-11-24', '15:50', 'INV-1032', 'AirPods Pro 2 (USB-C)', 'AirPods', 1, 365000, 'Paid', 'Walk-in', 'Cash', 295000],
  ['2026-11-24', '18:05', 'INV-1033', 'Samsung Galaxy A55 5G 256GB', 'Samsung', 2, 1220000, 'Paid', 'WhatsApp', 'Transfer', 520000],

  // Day 10: 2026-11-25
  ['2026-11-25', '10:05', 'INV-1034', 'iPhone 16 Pro Max 256GB', 'iPhones', 1, 2120000, 'Paid', 'Instagram', 'Transfer', 1820000],
  ['2026-11-25', '12:50', 'INV-1035', 'MacBook Air M2 13" 256GB', 'MacBooks', 1, 1550000, 'Paid', 'Walk-in', 'Transfer', 1340000],
  ['2026-11-25', '15:30', 'INV-1036', 'Apple 20W USB-C Power Adapter', 'Chargers', 3, 105000, 'Paid', 'Walk-in', 'Cash', 24000],
  ['2026-11-25', '17:18', 'INV-1037', 'iPhone 14 128GB', 'iPhones', 1, 970000, 'Paid', 'WhatsApp', 'Transfer', 830000],

  // Blank row in messy sheet (deliberately skipped & counted)
  [null, null, null, null, null, null, null, null, null, null, null],

  // Day 11: 2026-11-26
  ['2026-11-26', '10:40', 'INV-1038', 'samsung galaxy s24 ultra 256gb ', 'Samsung', 1, 'N 1,650,000', 'Paid', 'Walk-in', 'Transfer', 1420000],
  ['2026-11-26', '13:10', 'INV-1039', 'AirPods Pro 2 (USB-C)', 'AirPods', 2, 730000, 'Paid', 'Instagram', 'Transfer', 295000],
  ['2026-11-26', '15:22', 'INV-1040', 'iPhone 15 128GB', 'iPhones', 1, 1180000, 'Paid', 'Walk-in', 'POS', 1020000],
  ['2026-11-26', '17:45', 'INV-1041', 'Anker 65W GaN Prime Charger', 'Chargers', 2, 144000, 'Paid', 'Walk-in', 'Cash', 52000],

  // Day 12: 2026-11-27
  ['2026-11-27', '11:15', 'INV-1042', 'MacBook Air M3 13" 256GB', 'MacBooks', 1, 1950000, 'Paid', 'Walk-in', 'Transfer', 1680000],
  ['2026-11-27', '14:00', 'INV-1043', 'iPhone 16 Pro 128GB', 'iPhones', 2, 3500000, 'Paid', 'WhatsApp', 'Transfer', 1520000],
  ['2026-11-27', '16:12', 'INV-1044', 'Samsung Galaxy Z Flip 6 256GB', 'Samsung', 1, 1460000, 'Paid', 'Walk-in', 'POS', 1260000],
  ['2026-11-27', '17:50', 'INV-1045', 'Apple 20W USB-C Power Adapter', 'Chargers', 2, 70000, 'Paid', 'Walk-in', 'Cash', 24000],

  // Day 13: 2026-11-28
  ['2026-11-28', '10:30', 'INV-1046', 'iPhone 15 Pro Max 256GB', 'iPhones', 1, 1720000, 'Paid', 'Walk-in', 'Transfer', 1480000],
  ['2026-11-28', '12:45', 'INV-1047', 'AirPods 4 (ANC)', 'AirPods', 2, 530000, 'Paid', 'Instagram', 'Transfer', 215000],
  ['2026-11-28', '14:55', 'INV-1048', 'Samsung Galaxy A55 5G 256GB', 'Samsung', 1, 610000, 'Paid', 'Walk-in', 'POS', 520000],
  ['2026-11-28', '16:20', 'INV-1049', 'iPhone 13 128GB', 'iPhones', 1, 810000, 'Paid', 'WhatsApp', 'Transfer', 690000],
  ['2026-11-28', '18:00', 'INV-1050', 'Anker 65W GaN Prime Charger', 'Chargers', 1, 72000, 'Paid', 'Walk-in', 'Cash', 52000],

  // Day 14 (Latest): 2026-11-29
  ['29/11/2026', '09:50', 'INV-1051', 'iPhone 16 Pro Max 256GB', 'iPhones', 1, '₦2,120,000', 'Paid', 'Walk-in', 'Transfer', 1820000],
  ['2026-11-29', '11:20', 'INV-1052', 'MacBook Pro M3 14" 512GB', 'MacBooks', 1, 2850000, 'Paid', 'WhatsApp', 'Transfer', 2450000],
  ['2026-11-29', '12:40', 'INV-1053', 'iPhone 15 ProMax 256GB', 'iPhones', 1, 1720000, 'Unpaid', 'WhatsApp', 'Transfer', 1480000],
  ['2026-11-29', '13:55', 'INV-1054', 'Samsung Galaxy S24 Ultra 256GB', 'Samsung', 1, 1650000, 'Pending', 'Instagram', 'Transfer', 1420000],
  ['2026-11-29', '14:35', 'INV-1055', 'AirPods Pro 2 (USB-C)', 'AirPods', 1, 365000, 'Paid', 'Walk-in', 'POS', 295000],
  ['2026-11-29', '14:35', 'INV-1055', 'AirPods Pro 2 (USB-C)', 'AirPods', 1, 365000, 'Paid', 'Walk-in', 'POS', 295000], // Confirmed duplicate row
  ['2026-11-29', '15:10', 'INV-1056', 'AirPods Pro 2 (USB-C)', 'AirPods', 1, 365000, 'Paid', 'Walk-in', 'Cash', 295000], // Genuine repeat sale
  ['2026-11-29', '16:05', 'INV-1057', 'Anker 65W GaN Prime Charger', 'Chargers', 2, 144000, 'Paid', 'Walk-in', 'Cash', 52000],
  ['2026-11-29', '17:15', 'INV-1058', 'AirPods Max (USB-C)', 'AirPods', 1, 920000, 'Paid', 'Walk-in', 'Transfer', 780000],
  ['2026-11-29', '18:10', 'INV-1059', 'iPhone 14 128GB', 'iPhones', 1, '', 'Paid', 'Walk-in', 'Cash', 830000], // Missing price row
];

export function createSampleSheets(): ParsedSheet[] {
  return [
    {
      id: 'sample::Sales',
      fileName: 'sample_sales_and_stock.xlsx',
      sheetName: 'Sales',
      headers: [...SAMPLE_SALES_HEADERS],
      rawRows: SAMPLE_SALES_ROWS.map((r) => [...r]),
      headerRowIndex: 1,
    },
    {
      id: 'sample::Stock',
      fileName: 'sample_sales_and_stock.xlsx',
      sheetName: 'Stock',
      headers: [...SAMPLE_STOCK_HEADERS],
      rawRows: SAMPLE_STOCK_ROWS.map((r) => [...r]),
      headerRowIndex: 1,
    },
  ];
}
