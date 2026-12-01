import {
  BedRecurringRules,
  BillingCycleType,
  CellMark,
  DaySlot,
  FormRowDefinition,
  PageDateInfo,
  PageKey,
  PageSheetData,
  PrintCalibration,
} from '../types/billing';

/**
 * 衛生福利部臺南醫院 內科病房治療費用及衛材使用紀錄單 (115.08.50本 C01126)
 * 完整三欄項目清單，行數與實體雙面計價單完全一致。
 * 未來若有新增或異動衛材代碼，可直接於此表維護擴充。
 */

export const COLUMN_1_ROWS: FormRowDefinition[] = [
  { id: 'c1-header', column: 1, kind: 'header' },
  { id: 'c1-sec-admit', column: 1, kind: 'section', name: '入 出 院 及 手 術 前 處 理' },
  { id: 'c1-01', column: 1, kind: 'item', code: '181256FL', name: '手圈(藍色)', hintType: 'check' },
  { id: 'c1-02', column: 1, kind: 'item', code: '1901023M', name: '紙膠布1吋' },
  { id: 'c1-03', column: 1, kind: 'item', code: '3400253M', name: '紙膠切台(大)' },
  { id: 'c1-04', column: 1, kind: 'item', code: '040501SL', name: '手術帽' },
  { id: 'c1-05', column: 1, kind: 'item', code: '1901033M', name: '緞帶膠' },

  { id: 'c1-sec-enema', column: 1, kind: 'section', name: '灌        腸' },
  { id: 'c1-06', column: 1, kind: 'item', code: '47006C', name: '磷酸鹽灌腸EVAC ENEMA' },
  { id: 'c1-07', column: 1, kind: 'item', code: '47007C', name: '留置灌腸(直腸給藥)' },
  { id: 'c1-08', column: 1, kind: 'item', code: '49001C', name: '糞嵌塞清除' },
  { id: 'c1-09', column: 1, kind: 'item', code: '212210EL', name: '肛管' },

  { id: 'c1-sec-cath', column: 1, kind: 'section', name: '導        尿' },
  { id: 'c1-10', column: 1, kind: 'item', code: '47013C', name: '一般導尿' },
  { id: 'c1-11', column: 1, kind: 'item', code: '47014C', name: '留置導尿(二叉)' },
  { id: 'c1-12', column: 1, kind: 'item', code: '50014C', name: '膀胱24小時連續沖洗(天)', hintType: 'check' },
  { id: 'c1-13', column: 1, kind: 'item', code: '50012C', name: '膀胱沖洗(次)' },
  { id: 'c1-14', column: 1, kind: 'item', code: 'A207E2W6', name: '矽質尿管(16Fr)' },
  { id: 'c1-15', column: 1, kind: 'item', code: 'A207E3W6', name: '矽質尿管(18Fr)' },

  { id: 'c1-sec-iv', column: 1, kind: 'section', name: '靜    脈    注    射' },
  { id: 'c1-16', column: 1, kind: 'item', code: '39004C-2', name: '大量液體點滴注射(住院)', hintType: 'tally' },
  { id: 'c1-17', column: 1, kind: 'item', code: 'I1', name: '靜脈留置針(插入)' },
  { id: 'c1-18', column: 1, kind: 'item', code: 'OPA', name: '人工血管注射' },
  { id: 'c1-19', column: 1, kind: 'item', code: '39010C', name: '藥物敏感反應試驗' },
  { id: 'c1-20', column: 1, kind: 'item', code: '09005C-7', name: '測血糖' },
  { id: 'c1-21', column: 1, kind: 'item', code: '94001C', name: '輸血(次)' },
  { id: 'c1-22', column: 1, kind: 'item', code: '39016B', name: '點滴幫浦(天)', hintType: 'check' },
  { id: 'c1-23', column: 1, kind: 'item', code: 'E30204PW', name: 'Y型輸血set' },
  { id: 'c1-24', column: 1, kind: 'item', code: 'E30169PW', name: '靜脈輸液套 大人IV SET' },
  { id: 'c1-25', column: 1, kind: 'item', code: '020609PW', name: '小兒IV SET' },
  { id: 'c1-26', column: 1, kind: 'item', code: 'E30155PW', name: '精密免針式輸液套(IV-bag)' },
  { id: 'c1-27', column: 1, kind: 'item', code: 'E30164U2', name: '幫浦輸液套' },
  { id: 'c1-28', column: 1, kind: 'item', code: 'E30163U2', name: '幫浦輸液套(含150cc量筒)' },
  { id: 'c1-29', column: 1, kind: 'item', code: '221227BD', name: '安全翼型真空採血組' },
  { id: 'c1-30', column: 1, kind: 'item', code: 'G301DGZZ', name: '1cc安全塑膠空針(優免)' },
  { id: 'c1-31', column: 1, kind: 'item', code: 'G301FFZZ', name: '3cc安全塑膠空針(優免)' },
  { id: 'c1-32', column: 1, kind: 'item', code: 'G301CIPW', name: '5cc安全塑膠空針(優免)' },
  { id: 'c1-33', column: 1, kind: 'item', code: 'G301FGZZ', name: '10cc安全塑膠空針(優免)' },
  { id: 'c1-34', column: 1, kind: 'item', code: 'G30183BB', name: '安全靜脈留置針18(優免)' },
  { id: 'c1-35', column: 1, kind: 'item', code: 'G3019BBB', name: '安全靜脈留置針20(優免)' },
  { id: 'c1-36', column: 1, kind: 'item', code: 'G3019CBB', name: '安全靜脈留置針22(優免)' },
  { id: 'c1-37', column: 1, kind: 'item', code: 'G3019DBB', name: '安全靜脈留置針24(優免)' },
  { id: 'c1-38', column: 1, kind: 'item', code: '220054BD', name: '18號安全針頭(優免)', discontinued: true },
  { id: 'c1-39', column: 1, kind: 'item', code: 'G301BEBD', name: '21號安全針頭(優免)' },
  { id: 'c1-40', column: 1, kind: 'item', code: 'G301EFZZ', name: '27號安全針頭(優免)' },
  { id: 'c1-41', column: 1, kind: 'item', code: 'G301AUPW', name: 'Iv注射帽' },
  { id: 'c1-42', column: 1, kind: 'item', code: 'G3018HBD', name: '安全血糖空針 1.0cc' },
  { id: 'c1-43', column: 1, kind: 'item', code: 'G3012HBD', name: '安全血糖空針 0.3cc' },
  { id: 'c1-44', column: 1, kind: 'item', code: 'G3011HBD', name: '安全血糖空針 0.5cc' },
  { id: 'c1-45', column: 1, kind: 'item', code: 'G301CJZZ', name: 'BD安全注射筆型針頭' },
  { id: 'c1-46', column: 1, kind: 'item', code: '221286BD', name: '安全雙向採血針' },
  { id: 'c1-47', column: 1, kind: 'item', code: '34087HBD', name: '動脈採血針(ABG)' },
  { id: 'c1-48', column: 1, kind: 'item', code: 'A2164BBA', name: 'PORT-A角針(3/4吋)' },
  { id: 'c1-49', column: 1, kind: 'item', code: 'A2163BBA', name: 'PORT-A角針(1吋)' },
  { id: 'c1-50', column: 1, kind: 'item', code: '200355BD', name: '安全真空採血配件(藍)' },
  { id: 'c1-51', column: 1, kind: 'item', code: '20036BBD', name: '安全轉接頭(粉)' },

  { id: 'c1-sec-o2', column: 1, kind: 'section', name: '氧    氣    治    療' },
  { id: 'c1-52', column: 1, kind: 'item', code: '57003C', name: '氧氣吸入使用費每小時O₂', hintType: 'number' },
  { id: 'c1-53', column: 1, kind: 'item', code: '57004C', name: '氧氣吸入使用費6hr以上/天', hintType: 'check' },
  { id: 'c1-54', column: 1, kind: 'item', code: '040203087', name: '手持式噴霧器' },
  { id: 'c1-55', column: 1, kind: 'item', code: '57021C', name: '蒸氣或噴霧吸入(次)' },
  { id: 'c1-56', column: 1, kind: 'item', code: '57022C', name: '蒸氣或噴霧吸入(天)4次以上', hintType: 'check' },
  { id: 'c1-57', column: 1, kind: 'item', code: '212068SL', name: 'O₂羅氏管(鼻導管)' },
  { id: 'c1-58', column: 1, kind: 'item', code: '70229', name: '蛇形管(節)' },
  { id: 'c1-59', column: 1, kind: 'item', code: '213901087', name: 'O₂潮濕瓶' },
];

export const COLUMN_2_ROWS: FormRowDefinition[] = [
  { id: 'c2-header', column: 2, kind: 'header' },
  { id: 'c2-01', column: 2, kind: 'item', code: '0402N2SL', name: '成人氧氣面罩' },
  { id: 'c2-02', column: 2, kind: 'item', code: '040207087', name: '純氧面罩' },
  { id: 'c2-03', column: 2, kind: 'item', code: '040204GW', name: '氧氣面罩(simple mask)' },
  { id: 'c2-04', column: 2, kind: 'item', code: '22030453', name: 'T-Piece' },
  { id: 'c2-05', column: 2, kind: 'item', code: '040237BE', name: '氣切領(氣切面罩)' },
  { id: 'c2-06', column: 2, kind: 'item', code: '57007C', name: '濕氣吸入治療/天/有管', hintType: 'check' },
  { id: 'c2-07', column: 2, kind: 'item', code: '57024B', name: '人工呼吸器噴霧吸入' },
  { id: 'c2-08', column: 2, kind: 'item', code: '040201BE', name: 'Venturi mask可調式氧氣面罩' },
  { id: 'c2-blank-1', column: 2, kind: 'blank' },
  { id: 'c2-blank-2', column: 2, kind: 'blank' },

  { id: 'c2-sec-suction', column: 2, kind: 'section', name: '抽        痰' },
  { id: 'c2-09', column: 2, kind: 'item', code: '47041C', name: '呼吸道抽吸(次)' },
  { id: 'c2-10', column: 2, kind: 'item', code: '47042C', name: '呼吸道抽吸(八次以上/天)', hintType: 'check' },
  { id: 'c2-11', column: 2, kind: 'item', code: '21151LPW', name: '抽痰連接管(外科引流接管)' },
  { id: 'c2-12', column: 2, kind: 'item', code: '200705YP', name: '黏液收集套' },

  { id: 'c2-sec-ng', column: 2, kind: 'section', name: '插 胃 管 ‧ 造 廔 口 護 理' },
  { id: 'c2-13', column: 2, kind: 'item', code: '47017C', name: '胃管插入' },
  { id: 'c2-14', column: 2, kind: 'item', code: '47017C', name: '胃管插入(未用傷口引流袋)' },
  { id: 'c2-15', column: 2, kind: 'item', code: '47018C', name: '胃灌食(天)', hintType: 'check' },
  { id: 'c2-16', column: 2, kind: 'item', code: '47020C', name: '胃減壓(天)', hintType: 'check' },
  { id: 'c2-17', column: 2, kind: 'item', code: '47066B', name: '造廔口灌食(天)', hintType: 'check' },
  { id: 'c2-18', column: 2, kind: 'item', code: 'E20441P2', name: '重力灌食袋' },
  { id: 'c2-19', column: 2, kind: 'item', code: 'E20491P2', name: '矽質鼻胃管(16Fr)' },
  { id: 'c2-20', column: 2, kind: 'item', code: 'E20413EF', name: '矽質鼻胃管(18Fr)' },
  { id: 'c2-21', column: 2, kind: 'item', code: 'E30526SQ', name: '愛得富單片開口便袋' },
  { id: 'c2-22', column: 2, kind: 'item', code: '49024B', name: '人工肛門造口袋置換術' },

  { id: 'c2-sec-cvc', column: 2, kind: 'section', name: '中  心  靜  脈  插  置' },
  { id: 'c2-23', column: 2, kind: 'item', code: '47015B', name: '中心靜脈導管置入(未用CVC monitor)' },
  { id: 'c2-24', column: 2, kind: 'item', code: '48011C', name: 'CVC護理(小)' },
  { id: 'c2-25', column: 2, kind: 'item', code: 'E20125LL', name: 'CVC監測器' },
  { id: 'c2-26', column: 2, kind: 'item', code: 'E20135W8', name: '雙腔靜脈導管組' },
  { id: 'c2-27', column: 2, kind: 'item', code: 'E20181BQ', name: '參腔靜脈導管組' },

  { id: 'c2-sec-trach', column: 2, kind: 'section', name: '氣 切 ‧ 插 氣 管 內 管' },
  { id: 'c2-28', column: 2, kind: 'item', code: '47031C', name: '氣管內管插管' },
  { id: 'c2-29', column: 2, kind: 'item', code: '56004C', name: '換氣切套管' },
  { id: 'c2-30', column: 2, kind: 'item', code: '56022C', name: '氣切護理(氣管造口處理)' },
  { id: 'c2-31', column: 2, kind: 'item', code: 'G3022DS5', name: '雪利氣切套管' },

  { id: 'c2-sec-puncture', column: 2, kind: 'section', name: '胸 腔 ‧ 腹 腔 穿 刺' },
  { id: 'c2-32', column: 2, kind: 'item', code: '29017C', name: '腹腔(水)穿刺' },
  { id: 'c2-33', column: 2, kind: 'item', code: '47021B', name: '胸腔引流(天)', hintType: 'check' },
  { id: 'c2-34', column: 2, kind: 'item', code: '47022B', name: '腹腔引流(天)', hintType: 'check' },
  { id: 'c2-35', column: 2, kind: 'item', code: '56010B', name: '胸腔插管' },
  { id: 'c2-36', column: 2, kind: 'item', code: '29012B', name: '胸腔穿刺' },
  { id: 'c2-37', column: 2, kind: 'item', code: 'A207V5BQ', name: '矽質膽道引流管(8Fr)' },
  { id: 'c2-38', column: 2, kind: 'item', code: 'A207S8BQ', name: '矽質膽道引流管(12Fr)' },
  { id: 'c2-39', column: 2, kind: 'item', code: 'A204214Q', name: '康諾連接管(滅菌)' },

  { id: 'c2-sec-care', column: 2, kind: 'section', name: '一    般    護    理' },
  { id: 'c2-40', column: 2, kind: 'item', code: '47071B', name: '熱敷三次(烤燈)天', hintType: 'check' },
  { id: 'c2-41', column: 2, kind: 'item', code: '47070B', name: '熱敷次(烤燈)' },
  { id: 'c2-42', column: 2, kind: 'item', code: '47039C', name: '冷/冰敷(次)' },
  { id: 'c2-43', column: 2, kind: 'item', code: '47002C', name: '薄荷油擦拭' },
  { id: 'c2-44', column: 2, kind: 'item', code: '51016C', name: 'Rivonol Packing(濕敷療法)' },
  { id: 'c2-45', column: 2, kind: 'item', code: '37038B', name: '化學藥物治療(       1h內)' },
  { id: 'c2-46', column: 2, kind: 'item', code: '05221A', name: '化學藥品處方服務費' },
  { id: 'c2-47', column: 2, kind: 'item', code: '48011C', name: '小換藥10cm以下(3x3紗布、沖洗棉籤)' },
  { id: 'c2-48', column: 2, kind: 'item', code: '48012C', name: '中換藥10-20cm(4x4紗布、沖洗棉籤)' },
  { id: 'c2-49', column: 2, kind: 'item', code: '48013C', name: '大換藥(20cm以上)' },
  { id: 'c2-50', column: 2, kind: 'item', code: '170334945', name: '沖洗棉籤5支' },
  { id: 'c2-51', column: 2, kind: 'item', code: '1905B9945', name: '紗布塊2X2(包)' },
  { id: 'c2-52', column: 2, kind: 'item', code: '1905C1945', name: '紗布塊3X3(包)' },
  { id: 'c2-53', column: 2, kind: 'item', code: '190595GW', name: '紗布塊4X4(包)' },
  { id: 'c2-54', column: 2, kind: 'item', code: '1905C6369', name: '摺疊紗布3X6', discontinued: true },
  { id: 'c2-55', column: 2, kind: 'item', code: '0202T9PS', name: '消毒檢診手套(S)' },
  { id: 'c2-56', column: 2, kind: 'item', code: '0202U0PS', name: '消毒檢診手套(M)' },
  { id: 'c2-57', column: 2, kind: 'item', code: '0202U1PS', name: '消毒檢診手套(L)' },
  { id: 'c2-58', column: 2, kind: 'item', code: '090957955', name: 'PDI潤滑' },
  { id: 'c2-59', column: 2, kind: 'item', code: '170329945', name: '口腔棉枝' },
];

export const COLUMN_3_ROWS: FormRowDefinition[] = [
  { id: 'c3-header', column: 3, kind: 'header' },
  { id: 'c3-01', column: 3, kind: 'item', code: '17034963B', name: '6吋棉棒' },
  { id: 'c3-02', column: 3, kind: 'item', code: '170354369', name: 'ENT棉棒' },
  { id: 'c3-03', column: 3, kind: 'item', code: '48010C', name: '擴創術' },
  { id: 'c3-04', column: 3, kind: 'item', code: '48025C', name: '拆線小於10公分' },
  { id: 'c3-05', column: 3, kind: 'item', code: '48026C', name: '拆線大於10公分' },
  { id: 'c3-06', column: 3, kind: 'item', code: '47093B', name: '約束(>6hr)', hintType: 'check' },
  { id: 'c3-07', column: 3, kind: 'item', code: '340193VA', name: '拋棄式甦醒球ambu' },
  { id: 'c3-08', column: 3, kind: 'item', code: '47028C', name: '去顫術(電擊)' },
  { id: 'c3-09', column: 3, kind: 'item', code: '47029C', name: '心肺甦醒術C.P.R' },
  { id: 'c3-10', column: 3, kind: 'item', code: '47032B', name: 'E.K.G monitor(天)', hintType: 'check' },
  { id: 'c3-11', column: 3, kind: 'item', code: '18001C', name: 'Complete E.K.G' },
  { id: 'c3-12', column: 3, kind: 'item', code: '33079781C', name: '電極片(成人)' },
  { id: 'c3-13', column: 3, kind: 'item', code: '47033B', name: '血壓監測', hintType: 'check' },
  { id: 'c3-14', column: 3, kind: 'item', code: '57017B', name: '血氧監測', hintType: 'check' },
  { id: 'c3-blank-1', column: 3, kind: 'blank' },
  { id: 'c3-blank-1b', column: 3, kind: 'blank' },

  { id: 'c3-sec-selfpay', column: 3, kind: 'section', name: '自        費' },
  { id: 'c3-15', column: 3, kind: 'item', code: 'A0038', name: '尿壺' },
  { id: 'c3-16', column: 3, kind: 'item', code: 'A0039', name: '便盆' },
  { id: 'c3-17', column: 3, kind: 'item', code: '70297', name: '尿套固定帶(個)' },
  { id: 'c3-18', column: 3, kind: 'item', code: '010111SY', name: '可折式集尿袋' },
  { id: 'c3-19', column: 3, kind: 'item', code: '100128LW', name: '會陰沖洗瓶' },
  { id: 'c3-20', column: 3, kind: 'item', code: '19011753', name: '氣切固定帶' },
  { id: 'c3-21', column: 3, kind: 'item', code: '020264PS', name: '無粉乳膠手套(100支/盒)(S)' },

  { id: 'c3-sec-free', column: 3, kind: 'section', name: '優        免' },
  { id: 'c3-22', column: 3, kind: 'item', code: '010112LL', name: '尿袋' },
  { id: 'c3-23', column: 3, kind: 'item', code: '01010288', name: '傷口引流袋750cc(蓄尿袋綁腳)' },
  { id: 'c3-24', column: 3, kind: 'item', code: '211903912', name: '咬嘴(咬口器)' },
  { id: 'c3-25', column: 3, kind: 'item', code: 'G30102PW', name: '3cc塑膠空針' },
  { id: 'c3-26', column: 3, kind: 'item', code: 'G30103PW', name: '5cc塑膠空針' },
  { id: 'c3-27', column: 3, kind: 'item', code: 'G301AFPW', name: '10cc塑膠空針' },
  { id: 'c3-28', column: 3, kind: 'item', code: 'G301DEZZ', name: '20cc塑膠空針' },
  { id: 'c3-29', column: 3, kind: 'item', code: '1905J3GM', name: 'Y紗(4X4)' },
  { id: 'c3-30', column: 3, kind: 'item', code: '1905J6GM', name: 'Y紗(3X3)' },
  { id: 'c3-31', column: 3, kind: 'item', code: '130010369', name: '棉墊(4"X6")' },
  { id: 'c3-32', column: 3, kind: 'item', code: '130007TW', name: '棉墊(5"X8")' },
  { id: 'c3-33', column: 3, kind: 'item', code: '130019GL', name: '棉墊(8"X12")' },
  { id: 'c3-34', column: 3, kind: 'item', code: '090102GC', name: '無菌剃刀' },
  { id: 'c3-35', column: 3, kind: 'item', code: 'G301OIZZ', name: '19號針頭' },
  { id: 'c3-36', column: 3, kind: 'item', code: 'G301OG39C', name: '21號針頭' },
  { id: 'c3-37', column: 3, kind: 'item', code: 'G301OF39C', name: '23號針頭' },
  { id: 'c3-38', column: 3, kind: 'item', code: 'G301NNZZ', name: '24號針頭' },
  { id: 'c3-39', column: 3, kind: 'item', code: '1914443M', name: '透明敷料(小)(6X7)' },
  { id: 'c3-40', column: 3, kind: 'item', code: '1914023M', name: '透明敷料(大)(10X12)' },
  { id: 'c3-41', column: 3, kind: 'item', code: '213904V7', name: '微量噴霧器' },
  { id: 'c3-42', column: 3, kind: 'item', code: '21200288', name: '氧氣連接管(雙頭管)' },
  { id: 'c3-43', column: 3, kind: 'item', code: '220001PW', name: '灌食空針' },
  { id: 'c3-44', column: 3, kind: 'item', code: '130102BB', name: '三路活塞' },
  { id: 'c3-45', column: 3, kind: 'item', code: '212004GA', name: '氧療用聖誕樹' },
  { id: 'c3-46', column: 3, kind: 'item', code: '15020666A', name: '小藥杯' },
  { id: 'c3-47', column: 3, kind: 'item', code: '13010BPW', name: 'T型延長輸液套' },
  { id: 'c3-48', column: 3, kind: 'item', code: '090196118', name: '11#手術尖刀' },
  { id: 'c3-49', column: 3, kind: 'item', code: '210811YP', name: 'Suction Tube(包)12Fr抽痰包' },
  { id: 'c3-50', column: 3, kind: 'item', code: '210812YP', name: 'Suction Tube(包)14Fr抽痰包' },
  { id: 'c3-51', column: 3, kind: 'item', code: '21336553', name: 'air way(90mm)' },
  { id: 'c3-52', column: 3, kind: 'item', code: '213331AR', name: '鼻咽呼吸道管7.5mm' },
  { id: 'c3-53', column: 3, kind: 'item', code: '20035BP2', name: '胸腔引流接管150公分' },
  { id: 'c3-54', column: 3, kind: 'item', code: '150166P2', name: '塑膠胸瓶1800cc' },
  { id: 'c3-55', column: 3, kind: 'item', code: '1304F9GM', name: '拋棄式導尿包' },
  { id: 'c3-56', column: 3, kind: 'item', code: '23150563A', name: '3-0 Nylon' },
  { id: 'c3-57', column: 3, kind: 'item', code: 'E30551P2', name: '腎臟造廔引流袋500cc' },
  { id: 'c3-58', column: 3, kind: 'item', code: 'E30549P2', name: '腎臟造廔引流袋2000cc' },
  { id: 'c3-59', column: 3, kind: 'item', code: '020442LL', name: '廢液收集器1500CC' },
  { id: 'c3-60', column: 3, kind: 'item', code: '130129PW', name: 'IV延長管' },
  { id: 'c3-61', column: 3, kind: 'item', code: '340170659', name: '紙洞巾' },
  { id: 'c3-blank-2', column: 3, kind: 'blank' },
  { id: 'c3-blank-3', column: 3, kind: 'blank' },
];

export const ALL_FORM_ROWS: FormRowDefinition[] = [
  ...COLUMN_1_ROWS,
  ...COLUMN_2_ROWS,
  ...COLUMN_3_ROWS,
];

export const ROW_BY_ID: Record<string, FormRowDefinition> = Object.fromEntries(
  ALL_FORM_ROWS.map((row) => [row.id, row])
);

export const DEFAULT_CALIBRATION: PrintCalibration = {
  offsetX: 0,
  offsetY: 0,
  separateBackOffset: false,
  backOffsetX: 0,
  backOffsetY: 0,
  scaleX: 100,
  scaleY: 100,
  dateBoxX: 0,
  dateBoxY: 0,
  inkColor: 'black',
  markScale: 1,
  printBedNumber: true,
  showTestGrid: false,
};

export interface RoutinePresetItem {
  rowId: string;
  mark: { type: 'tally' | 'check' | 'number'; count: number };
}

export interface RoutinePreset {
  id: 'with-iv' | 'without-iv';
  label: string;
  description: string;
  items: RoutinePresetItem[];
}

export const ROUTINE_PRESETS: RoutinePreset[] = [
  {
    id: 'with-iv',
    label: '常規計價(有點滴)',
    description: '沖洗棉籤5支×1、口腔棉枝×1、6吋棉棒×1、3cc空針×1、20cc空針×1、19號針頭×1、小藥杯×3',
    items: [
      { rowId: 'c2-50', mark: { type: 'tally', count: 1 } }, // 170334945 沖洗棉籤5支
      { rowId: 'c2-59', mark: { type: 'tally', count: 1 } }, // 170329945 口腔棉枝
      { rowId: 'c3-01', mark: { type: 'tally', count: 1 } }, // 17034963B 6吋棉棒
      { rowId: 'c3-25', mark: { type: 'tally', count: 1 } }, // G30102PW 3cc塑膠空針
      { rowId: 'c3-28', mark: { type: 'tally', count: 1 } }, // G301DEZZ 20cc塑膠空針
      { rowId: 'c3-35', mark: { type: 'tally', count: 1 } }, // G301OIZZ 19號針頭
      { rowId: 'c3-46', mark: { type: 'tally', count: 3 } }, // 15020666A 小藥杯
    ],
  },
  {
    id: 'without-iv',
    label: '常規計價(無點滴)',
    description: '沖洗棉籤5支×1、口腔棉枝×1、6吋棉棒×1、小藥杯×3',
    items: [
      { rowId: 'c2-50', mark: { type: 'tally', count: 1 } }, // 170334945 沖洗棉籤5支
      { rowId: 'c2-59', mark: { type: 'tally', count: 1 } }, // 170329945 口腔棉枝
      { rowId: 'c3-01', mark: { type: 'tally', count: 1 } }, // 17034963B 6吋棉棒
      { rowId: 'c3-46', mark: { type: 'tally', count: 3 } }, // 15020666A 小藥杯
    ],
  },
];

export function createEmptyPageData(): PageSheetData {
  return {
    marks: {},
    customLabels: {},
    restraintChecked: false,
    restraintReleaseDate: '',
    dateSerial: '',
  };
}

const WEEKDAY_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function formatShortMD(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatMDWeekday(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()} (${WEEKDAY_ZH[date.getDay()]})`;
}

/**
 * Given any date, snap it to the Monday (for Mon–Thu) or Friday (for Fri–Sun)
 * of the corresponding billing cycle.
 */
export function snapDateToCycle(date: Date): { cycleType: BillingCycleType; cycleStartDate: string } {
  const dow = date.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  if (dow >= 1 && dow <= 4) {
    const monday = addDays(date, 1 - dow);
    return { cycleType: 'mon-thu', cycleStartDate: toIsoDate(monday) };
  }
  // Fri (5) -> 0, Sat (6) -> -1, Sun (0) -> -2
  const diffToFri = dow === 0 ? -2 : 5 - dow;
  const friday = addDays(date, diffToFri);
  return { cycleType: 'fri-sun', cycleStartDate: toIsoDate(friday) };
}

/**
 * Shift from the current billing cycle to the next (+1) or previous (-1) cycle.
 * Mon-Thu -> next is Fri-Sun (+4 days); Fri-Sun -> next is Mon-Thu (+3 days).
 */
export function shiftBillingCycle(
  cycleType: BillingCycleType,
  cycleStartDate: string,
  direction: 1 | -1
): { cycleType: BillingCycleType; cycleStartDate: string } {
  const start = parseIsoDate(cycleStartDate);
  if (direction === 1) {
    if (cycleType === 'mon-thu') {
      return { cycleType: 'fri-sun', cycleStartDate: toIsoDate(addDays(start, 4)) };
    }
    return { cycleType: 'mon-thu', cycleStartDate: toIsoDate(addDays(start, 3)) };
  } else {
    if (cycleType === 'mon-thu') {
      return { cycleType: 'fri-sun', cycleStartDate: toIsoDate(addDays(start, -3)) };
    }
    return { cycleType: 'mon-thu', cycleStartDate: toIsoDate(addDays(start, -4)) };
  }
}

/**
 * Switch cycle type within the same calendar week (Mon–Sun).
 */
export function switchCycleWithinWeek(
  currentType: BillingCycleType,
  cycleStartDate: string,
  targetType: BillingCycleType
): { cycleType: BillingCycleType; cycleStartDate: string } {
  if (currentType === targetType) {
    return { cycleType: currentType, cycleStartDate };
  }
  const start = parseIsoDate(cycleStartDate);
  if (targetType === 'fri-sun') {
    // Mon -> Fri (+4 days)
    return { cycleType: 'fri-sun', cycleStartDate: toIsoDate(addDays(start, 4)) };
  }
  // Fri -> Mon (-4 days)
  return { cycleType: 'mon-thu', cycleStartDate: toIsoDate(addDays(start, -4)) };
}

/**
 * Build display dates for Page 1 (front) and Page 2 (back) according to the hospital rule:
 * - Mon–Thu: Page 1 = Mon、Tue; Page 2 = Wed、Thu
 * - Fri–Sun: Page 1 = Fri、Sat; Page 2 = Sun (1 day only)
 */
export function getCycleDateInfo(cycleType: BillingCycleType, cycleStartDate: string): PageDateInfo {
  const d1 = parseIsoDate(cycleStartDate);
  const d2 = addDays(d1, 1);
  const d3 = addDays(d1, 2);
  const d4 = addDays(d1, 3);

  const p1d1 = formatShortMD(d1);
  const p1d2 = formatShortMD(d2);
  const p2d1 = formatShortMD(d3);

  if (cycleType === 'mon-thu') {
    const p2d2 = formatShortMD(d4);
    return {
      page1: {
        day1: p1d1,
        day2: p1d2,
        day1Full: formatMDWeekday(d1),
        day2Full: formatMDWeekday(d2),
        label: `${p1d1}、${p1d2}`,
        hasDay2: true,
      },
      page2: {
        day1: p2d1,
        day2: p2d2,
        day1Full: formatMDWeekday(d3),
        day2Full: formatMDWeekday(d4),
        label: `${p2d1}、${p2d2}`,
        hasDay2: true,
      },
      rangeLabel: `${formatMDWeekday(d1)} ～ ${formatMDWeekday(d4)}`,
    };
  }

  return {
    page1: {
      day1: p1d1,
      day2: p1d2,
      day1Full: formatMDWeekday(d1),
      day2Full: formatMDWeekday(d2),
      label: `${p1d1}、${p1d2}`,
      hasDay2: true,
    },
    page2: {
      day1: p2d1,
      day2: null,
      day1Full: formatMDWeekday(d3),
      day2Full: null,
      label: `${p2d1}`,
      hasDay2: false,
    },
    rangeLabel: `${formatMDWeekday(d1)} ～ ${formatMDWeekday(d3)}`,
  };
}

export function getCycleKey(cycleType: BillingCycleType, cycleStartDate: string): string {
  return `${cycleType}:${cycleStartDate}`;
}

export function diffIsoDays(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

export interface CycleDaySlotInfo {
  pageKey: PageKey;
  daySlot: DaySlot;
  isoDate: string;
  shortMD: string;
  fullLabel: string;
}

export function getCycleDaySlots(
  cycleType: BillingCycleType,
  cycleStartDate: string
): CycleDaySlotInfo[] {
  const start = parseIsoDate(cycleStartDate);
  const d0 = start;
  const d1 = addDays(start, 1);
  const d2 = addDays(start, 2);
  const slots: CycleDaySlotInfo[] = [
    {
      pageKey: 'page1',
      daySlot: 0,
      isoDate: toIsoDate(d0),
      shortMD: formatShortMD(d0),
      fullLabel: formatMDWeekday(d0),
    },
    {
      pageKey: 'page1',
      daySlot: 1,
      isoDate: toIsoDate(d1),
      shortMD: formatShortMD(d1),
      fullLabel: formatMDWeekday(d1),
    },
    {
      pageKey: 'page2',
      daySlot: 0,
      isoDate: toIsoDate(d2),
      shortMD: formatShortMD(d2),
      fullLabel: formatMDWeekday(d2),
    },
  ];
  if (cycleType === 'mon-thu') {
    const d3 = addDays(start, 3);
    slots.push({
      pageKey: 'page2',
      daySlot: 1,
      isoDate: toIsoDate(d3),
      shortMD: formatShortMD(d3),
      fullLabel: formatMDWeekday(d3),
    });
  }
  return slots;
}

/**
 * Populate recurring auto-billing marks across both pages of a cycle.
 * Only fills empty cells so manual overrides or counts are never overwritten.
 */
export function applyRecurringRulesToPages(
  pages: Record<PageKey, PageSheetData>,
  cycleType: BillingCycleType,
  cycleStartDate: string,
  rules?: BedRecurringRules,
  options?: { onlyAfterIso?: string }
): Record<PageKey, PageSheetData> {
  if (!rules || (!rules.ivFluidStartDate && !rules.ivSetStartDate && !rules.ngFeedingStartDate)) {
    return pages;
  }

  const nextPages: Record<PageKey, PageSheetData> = {
    page1: { ...pages.page1, marks: { ...pages.page1.marks } },
    page2: { ...pages.page2, marks: { ...pages.page2.marks } },
  };

  const slots = getCycleDaySlots(cycleType, cycleStartDate);

  const setIfEmpty = (pageKey: PageKey, rowId: string, daySlot: DaySlot, mark: CellMark) => {
    const key = `${rowId}:${daySlot}`;
    if (!nextPages[pageKey].marks[key]) {
      nextPages[pageKey].marks[key] = mark;
    }
  };

  for (const slot of slots) {
    if (options?.onlyAfterIso && diffIsoDays(options.onlyAfterIso, slot.isoDate) <= 0) {
      continue;
    }

    // Rule 1: 39004C-2 (c1-16) every 3 days with tally
    if (rules.ivFluidStartDate) {
      const diff = diffIsoDays(rules.ivFluidStartDate, slot.isoDate);
      if (diff >= 0 && diff % 3 === 0) {
        setIfEmpty(slot.pageKey, 'c1-16', slot.daySlot, { type: 'tally', count: 1 });
      }
    }

    // Rule 2: I1 (c1-17) + E30155PW (c1-26) + G301AUPW (c1-41) every 4 days with tally
    if (rules.ivSetStartDate) {
      const diff = diffIsoDays(rules.ivSetStartDate, slot.isoDate);
      if (diff >= 0 && diff % 4 === 0) {
        setIfEmpty(slot.pageKey, 'c1-17', slot.daySlot, { type: 'tally', count: 1 });
        setIfEmpty(slot.pageKey, 'c1-26', slot.daySlot, { type: 'tally', count: 1 });
        setIfEmpty(slot.pageKey, 'c1-41', slot.daySlot, { type: 'tally', count: 1 });
      }
    }

    // Rule 3: 47018C (c2-15) daily from start date onward with check
    if (rules.ngFeedingStartDate) {
      const diff = diffIsoDays(rules.ngFeedingStartDate, slot.isoDate);
      if (diff >= 0) {
        setIfEmpty(slot.pageKey, 'c2-15', slot.daySlot, { type: 'check', count: 1 });
      }
    }
  }

  return nextPages;
}

/**
 * Calculate the next due date (formatted M/D) strictly after `refIsoDate` for a periodic schedule.
 */
export function getNextDueShortMD(startIso: string, intervalDays: number, refIsoDate: string): string {
  const diff = diffIsoDays(startIso, refIsoDate);
  const steps = diff < 0 ? 0 : Math.floor(diff / intervalDays) + 1;
  return formatShortMD(addDays(parseIsoDate(startIso), steps * intervalDays));
}
