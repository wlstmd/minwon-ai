export const CATEGORIES = {
  "불법주정차": { department: "교통행정과", days: "3~5일" },
  "쓰레기 무단투기": { department: "청소행정과", days: "2~3일" },
  "도로·보도 파손": { department: "도로관리과", days: "5~7일" },
  "가로등·보안등 고장": { department: "안전총괄과", days: "3~5일" },
  "소음·진동": { department: "환경위생과", days: "3~5일" },
  "불법 광고물·현수막": { department: "건축과", days: "5~7일" },
  "공원·녹지시설 파손": { department: "공원녹지과", days: "5~7일" },
  "유기동물·반려동물 민원": { department: "환경위생과", days: "3~5일" },
  "공유킥보드·자전거 방치": { department: "교통행정과", days: "2~3일" },
  "빈집·노후시설 안전": { department: "건축과", days: "7일 이내" },
  "기타": { department: "민원봉사과", days: "7일 이내" },
} as const;

export type Category = keyof typeof CATEGORIES;
