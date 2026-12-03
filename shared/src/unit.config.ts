/**
 * Cấu hình đơn vị mặc định — NƠI DUY NHẤT chứa tên đơn vị giữ chỗ.
 * Giá trị thực được lưu ở bảng SiteSetting (sửa trong Admin → Cấu hình đơn vị).
 * Seed dùng file này để khởi tạo SiteSetting lần đầu.
 */
export type UnitType = 'XA' | 'PHUONG' | 'THI_TRAN';

export const UNIT_TYPE_LABEL: Record<UnitType, string> = {
  XA: 'xã',
  PHUONG: 'phường',
  THI_TRAN: 'thị trấn',
};

export const UNIT_PLACEHOLDER_NAME = 'Hạc Thành';

export const UNIT_DEFAULTS = {
  unitType: 'PHUONG' as UnitType,
  /** Tên địa danh (không kèm "Công an xã"). Đổi một lần trong Admin. */
  placeName: UNIT_PLACEHOLDER_NAME,
  address: 'Trụ sở UBND phường Hạc Thành, tỉnh Thanh Hóa [cập nhật số nhà, đường]',
  hotline: '0900 000 000',
  slogan: 'Cổng thông tin số của UBND phường',
  primaryColor: '#B3121B',
  workingHours: 'Buổi sáng: 07:00 – 11:30; Buổi chiều: 13:30 – 17:00 (thứ Hai đến thứ Sáu)',
  /** Tâm bản đồ mặc định (khu vực trung tâm Thanh Hóa) — Admin chỉnh theo địa bàn thật. */
  mapCenter: { lat: 19.8067, lng: 105.7852, zoom: 14 },
};

/** Tên hiển thị đầy đủ: "UBND phường Hạc Thành". */
export function unitDisplayName(unitType: UnitType, placeName: string): string {
  return `UBND ${UNIT_TYPE_LABEL[unitType]} ${placeName}`.trim();
}
