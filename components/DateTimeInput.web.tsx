import type { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { colors } from "@/constants/theme";
export type { DateTimePickerEvent };
type Props = { value: Date; mode: "date" | "time"; display?: string; is24Hour?: boolean; onChange: (event: DateTimePickerEvent, date?: Date) => void };
const pad = (n: number) => String(n).padStart(2, "0");
export default function DateTimeInput({value,mode,onChange}: Props) {
 const formatted = mode === "date" ? `${value.getFullYear()}-${pad(value.getMonth()+1)}-${pad(value.getDate())}` : `${pad(value.getHours())}:${pad(value.getMinutes())}`;
 return <input aria-label={mode === "date" ? "Datum" : "Tijd"} type={mode} value={formatted} onChange={e => {
  if (!e.target.value) return;
  const next = new Date(value);
  if(mode === "date"){ const [y,m,d]=e.target.value.split("-").map(Number); next.setFullYear(y,m-1,d); }
  else { const [h,m]=e.target.value.split(":").map(Number); next.setHours(h,m,0,0); }
  onChange({type:"set",nativeEvent:{timestamp:next.getTime(),utcOffset:-next.getTimezoneOffset()}},next);
 }} style={{boxSizing:"border-box",width:"100%",padding:12,border:"1px solid "+colors.border,borderRadius:10,color:colors.text,background:colors.card,fontSize:16}} />;
}
