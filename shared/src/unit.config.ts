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

export const UNIT_PLACEHOLDER_NAME = '[TÊN XÃ]';

export const UNIT_DEFAULTS = {
  unitType: 'XA' as UnitType,
  /** Tên địa danh (không kèm "Công an xã"). Đổi một lần trong Admin. */
  placeName: UNIT_PLACEHOLDER_NAME,
  address: 'Số 1, Thôn 1, xã [TÊN XÃ], huyện [TÊN HUYỆN], tỉnh [TÊN TỈNH]',
  hotline: '0900 000 000',
  slogan: 'Kỷ luật nhất - Trung thành nhất - Gần dân nhất',
  primaryColor: '#0B5FA5',
  workingHours: 'Buổi sáng: 07:00 – 11:30; Buổi chiều: 13:30 – 17:00 (thứ Hai đến thứ Sáu)',
  /** Tâm bản đồ mặc định (Hà Nội) — Admin chỉnh theo địa bàn thật. */
  mapCenter: { lat: 21.0285, lng: 105.8542, zoom: 14 },
};

/** Tên hiển thị đầy đủ: "Công an xã [TÊN XÃ]". */
export function unitDisplayName(unitType: UnitType, placeName: string): string {
  return `Công an ${UNIT_TYPE_LABEL[unitType]} ${placeName}`.trim();
}
