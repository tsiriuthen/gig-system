/**
 * Thai administrative divisions for the address picker: province → district
 * (อำเภอ/เขต) → subdistrict (ตำบล/แขวง), each subdistrict with its postcode.
 *
 * The real app loads the full list (77 provinces, ~7,400 subdistricts) from the
 * API. SAMPLE_ADDRESS_DATA has all 77 provinces but districts for only four of
 * them (Bangkok, Nonthaburi, Pathum Thani, Chiang Mai), for stories and the dev page.
 */

export interface Subdistrict {
  id: string;
  name: string;
  zipcode: string;
}

export interface District {
  id: string;
  name: string;
  subdistricts: Subdistrict[];
}

export interface Province {
  id: string;
  name: string;
  districts: District[];
}

export const BANGKOK_ID = "10";

/** Bangkok uses เขต/แขวง; every other province uses อำเภอ/ตำบล. */
export function divisionLabels(provinceId: string) {
  return provinceId === BANGKOK_ID
    ? { district: "เขต", subdistrict: "แขวง" }
    : { district: "อำเภอ", subdistrict: "ตำบล" };
}

export function lookup(data: Province[], provinceId: string, districtId: string, subdistrictId: string) {
  const province = data.find((p) => p.id === provinceId);
  const district = province?.districts.find((d) => d.id === districtId);
  const subdistrict = district?.subdistricts.find((s) => s.id === subdistrictId);
  return { province, district, subdistrict };
}

export interface AddressParts {
  addressLine1: string;
  addressLine2: string;
  provinceId: string;
  districtId: string;
  subdistrictId: string;
  zipcode: string;
}

/** One-line address in the usual Thai order, as printed on tax documents. */
export function formatAddress(data: Province[], a: AddressParts) {
  const { province, district, subdistrict } = lookup(data, a.provinceId, a.districtId, a.subdistrictId);
  const bkk = a.provinceId === BANGKOK_ID;
  return [
    a.addressLine1.trim(),
    a.addressLine2.trim(),
    subdistrict && `${bkk ? "แขวง" : "ตำบล"}${subdistrict.name}`,
    district && `${bkk ? "เขต" : "อำเภอ"}${district.name}`,
    province && (bkk ? province.name : `จังหวัด${province.name}`),
    a.zipcode,
  ]
    .filter(Boolean)
    .join(" ");
}

// Ids follow the Department of Provincial Administration codes (province 2 digits,
// district 4, subdistrict 6).
const DETAILED: Province[] = [
  {
    id: "10",
    name: "กรุงเทพมหานคร",
    districts: [
      {
        id: "1007",
        name: "ปทุมวัน",
        subdistricts: [
          { id: "100701", name: "รองเมือง", zipcode: "10330" },
          { id: "100702", name: "วังใหม่", zipcode: "10330" },
          { id: "100703", name: "ปทุมวัน", zipcode: "10330" },
          { id: "100704", name: "ลุมพินี", zipcode: "10330" },
        ],
      },
      {
        id: "1014",
        name: "พญาไท",
        subdistricts: [
          { id: "101401", name: "สามเสนใน", zipcode: "10400" },
          { id: "101406", name: "พญาไท", zipcode: "10400" },
        ],
      },
      {
        id: "1047",
        name: "บางนา",
        subdistricts: [
          { id: "104702", name: "บางนาเหนือ", zipcode: "10260" },
          { id: "104703", name: "บางนาใต้", zipcode: "10260" },
        ],
      },
    ],
  },
  {
    id: "12",
    name: "นนทบุรี",
    districts: [
      {
        id: "1201",
        name: "เมืองนนทบุรี",
        subdistricts: [
          { id: "120101", name: "สวนใหญ่", zipcode: "11000" },
          { id: "120102", name: "ตลาดขวัญ", zipcode: "11000" },
          { id: "120103", name: "บางเขน", zipcode: "11000" },
          { id: "120104", name: "บางกระสอ", zipcode: "11000" },
          { id: "120105", name: "ท่าทราย", zipcode: "11000" },
        ],
      },
      {
        id: "1206",
        name: "ปากเกร็ด",
        subdistricts: [
          { id: "120601", name: "ปากเกร็ด", zipcode: "11120" },
          { id: "120602", name: "บางตลาด", zipcode: "11120" },
        ],
      },
    ],
  },
  {
    id: "13",
    name: "ปทุมธานี",
    districts: [
      {
        id: "1303",
        name: "ธัญบุรี",
        subdistricts: [
          { id: "130301", name: "ประชาธิปัตย์", zipcode: "12130" },
          { id: "130302", name: "บึงยี่โถ", zipcode: "12130" },
          { id: "130303", name: "รังสิต", zipcode: "12110" },
          { id: "130304", name: "ลำผักกูด", zipcode: "12110" },
        ],
      },
    ],
  },
  {
    id: "50",
    name: "เชียงใหม่",
    districts: [
      {
        id: "5001",
        name: "เมืองเชียงใหม่",
        subdistricts: [
          { id: "500101", name: "ศรีภูมิ", zipcode: "50200" },
          { id: "500102", name: "พระสิงห์", zipcode: "50200" },
          { id: "500103", name: "หายยา", zipcode: "50100" },
          { id: "500104", name: "ช้างม่อย", zipcode: "50300" },
          { id: "500105", name: "ช้างคลาน", zipcode: "50100" },
          { id: "500106", name: "วัดเกต", zipcode: "50000" },
          { id: "500107", name: "ช้างเผือก", zipcode: "50300" },
          { id: "500108", name: "สุเทพ", zipcode: "50200" },
        ],
      },
    ],
  },
];

/** All 77 provinces by Department of Provincial Administration code. */
const PROVINCE_NAMES: Record<string, string> = {
  "10": "กรุงเทพมหานคร", "11": "สมุทรปราการ", "12": "นนทบุรี", "13": "ปทุมธานี", "14": "พระนครศรีอยุธยา",
  "15": "อ่างทอง", "16": "ลพบุรี", "17": "สิงห์บุรี", "18": "ชัยนาท", "19": "สระบุรี", "20": "ชลบุรี",
  "21": "ระยอง", "22": "จันทบุรี", "23": "ตราด", "24": "ฉะเชิงเทรา", "25": "ปราจีนบุรี", "26": "นครนายก",
  "27": "สระแก้ว", "30": "นครราชสีมา", "31": "บุรีรัมย์", "32": "สุรินทร์", "33": "ศรีสะเกษ",
  "34": "อุบลราชธานี", "35": "ยโสธร", "36": "ชัยภูมิ", "37": "อำนาจเจริญ", "38": "บึงกาฬ",
  "39": "หนองบัวลำภู", "40": "ขอนแก่น", "41": "อุดรธานี", "42": "เลย", "43": "หนองคาย", "44": "มหาสารคาม",
  "45": "ร้อยเอ็ด", "46": "กาฬสินธุ์", "47": "สกลนคร", "48": "นครพนม", "49": "มุกดาหาร", "50": "เชียงใหม่",
  "51": "ลำพูน", "52": "ลำปาง", "53": "อุตรดิตถ์", "54": "แพร่", "55": "น่าน", "56": "พะเยา", "57": "เชียงราย",
  "58": "แม่ฮ่องสอน", "60": "นครสวรรค์", "61": "อุทัยธานี", "62": "กำแพงเพชร", "63": "ตาก", "64": "สุโขทัย",
  "65": "พิษณุโลก", "66": "พิจิตร", "67": "เพชรบูรณ์", "70": "ราชบุรี", "71": "กาญจนบุรี", "72": "สุพรรณบุรี",
  "73": "นครปฐม", "74": "สมุทรสาคร", "75": "สมุทรสงคราม", "76": "เพชรบุรี", "77": "ประจวบคีรีขันธ์",
  "80": "นครศรีธรรมราช", "81": "กระบี่", "82": "พังงา", "83": "ภูเก็ต", "84": "สุราษฎร์ธานี", "85": "ระนอง",
  "86": "ชุมพร", "90": "สงขลา", "91": "สตูล", "92": "ตรัง", "93": "พัทลุง", "94": "ปัตตานี", "95": "ยะลา",
  "96": "นราธิวาส",
};

export const SAMPLE_ADDRESS_DATA: Province[] = Object.entries(PROVINCE_NAMES).map(
  ([id, name]) => DETAILED.find((p) => p.id === id) ?? { id, name, districts: [] },
);

/** Bangkok first, then the rest in Thai alphabetical order, as people expect to scan them. */
export function sortProvinces(provinces: Province[]) {
  return [...provinces].sort((a, b) =>
    a.id === BANGKOK_ID ? -1 : b.id === BANGKOK_ID ? 1 : a.name.localeCompare(b.name, "th"),
  );
}
