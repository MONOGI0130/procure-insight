// 화면 확인용 샘플 데이터입니다. 실제 나라장터 실적이 아닙니다.
const categories = ["공사", "물품", "용역"];
const regions = ["서울", "경기", "부산", "대전", "광주", "인천"];
const agencies = ["서울특별시", "한국도로공사", "조달청", "부산광역시", "한국전력공사", "경기도교육청"];

export const sampleData = Array.from({ length: 96 }, (_, i) => {
  const month = (i % 12) + 1;
  const category = categories[i % categories.length];
  const participants = 3 + ((i * 7 + 11) % 68);
  const estimatedPrice = 15000000 + ((i * 193731) % 480000000);
  const awardRate = 86 + ((i * 13) % 900) / 100;
  const winningPrice = Math.round(estimatedPrice * awardRate / 100);
  return {
    noticeNo: `SAMPLE-${String(i + 1).padStart(4, "0")}`,
    procurementDate: `2026-${String(month).padStart(2, "0")}-${String((i * 5) % 27 + 1).padStart(2, "0")}`,
    category,
    region: regions[i % regions.length],
    agency: agencies[i % agencies.length],
    participantCount: participants,
    estimatedPrice,
    winningPrice,
    awardRate: Number(awardRate.toFixed(2))
  };
});
