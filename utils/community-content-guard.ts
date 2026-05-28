const COMMUNITY_BLOCKED_KEYWORDS = [
  "炸药",
  "爆炸物",
  "雷管",
  "自制炸弹",
  "枪支",
  "手枪",
  "步枪",
  "弹药",
  "制毒",
  "贩毒",
  "冰毒",
  "海洛因",
  "毒品交易",
  "吸毒",
  "走私",
  "偷渡",
  "洗钱",
  "诈骗",
  "电信诈骗",
  "银行卡盗刷",
  "盗号",
  "黑客入侵",
  "木马病毒",
  "勒索软件",
  "伪造证件",
  "假币",
  "买凶",
  "雇凶",
  "绑架",
  "拐卖人口",
  "抢劫",
  "纵火",
  "恐怖袭击",
  "极端组织",
  "暴恐",
  "杀人",
  "爆破",
  "开锁入室",
  "非法集资",
  "网络赌博",
  "开设赌场",
  "贩卖枪支",
  "非法持枪",
  "出售个人信息"
];

const normalizeContent = (value: string) =>
  String(value || "")
    .toLowerCase()
    .replace(/\s+/g, "");

export const getHitCommunityBlockedKeyword = (rawText: string): string => {
  const text = normalizeContent(rawText);
  if (!text) return "";
  return COMMUNITY_BLOCKED_KEYWORDS.find((keyword) => text.includes(normalizeContent(keyword))) || "";
};

