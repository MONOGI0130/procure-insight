import React, { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  LineChart, Line, PieChart, Pie, Cell, Legend
} from "recharts";
import {
  Activity, Building2, ChartNoAxesCombined, FileUp, Filter, MapPinned,
  RefreshCw, Search, Trophy, Users, Database, Download
} from "lucide-react";
import { sampleData } from "./data";

const number = (v) => Number(String(v ?? "").replace(/[,%₩원\s]/g, "")) || 0;
const money = (v) => v >= 100000000 ? `${(v / 100000000).toFixed(1)}억` : v >= 10000 ? `${(v / 10000).toFixed(0)}만` : `${Math.round(v).toLocaleString()}원`;
const COLORS = ["#5b8def", "#25b99a", "#f5a623", "#a78bfa", "#f472b6", "#60a5fa"];

function normalizeRow(row, index) {
  const pick = (...keys) => {
    for (const key of keys) if (row[key] !== undefined && row[key] !== "") return row[key];
    return "";
  };
  const estimatedPrice = number(pick("estimatedPrice", "예정가격", "추정가격", "기초금액"));
  const winningPrice = number(pick("winningPrice", "낙찰금액", "낙찰가격"));
  const rateInput = number(pick("awardRate", "낙찰률"));
  const awardRate = rateInput || (estimatedPrice && winningPrice ? winningPrice / estimatedPrice * 100 : 0);
  return {
    noticeNo: String(pick("noticeNo", "공고번호") || `CSV-${index + 1}`),
    procurementDate: String(pick("procurementDate", "공고일", "개찰일", "입찰공고일") || ""),
    category: String(pick("category", "업무구분", "공고종류", "분류") || "미분류"),
    region: String(pick("region", "지역", "수요기관지역") || "미분류"),
    agency: String(pick("agency", "수요기관", "발주기관") || "미분류"),
    participantCount: number(pick("participantCount", "참여업체수", "입찰참가업체수", "투찰업체수")),
    estimatedPrice, winningPrice, awardRate: Number(awardRate.toFixed(2))
  };
}

function StatCard({ icon: Icon, label, value, note }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>{note}</small></div>;
}

export default function App() {
  const [data, setData] = useState(sampleData);
  const [category, setCategory] = useState("전체");
  const [region, setRegion] = useState("전체");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("샘플 데이터");
  const fileRef = useRef(null);

  const categories = useMemo(() => ["전체", ...new Set(data.map(d => d.category).filter(Boolean))], [data]);
  const regions = useMemo(() => ["전체", ...new Set(data.map(d => d.region).filter(Boolean))], [data]);

  const filtered = useMemo(() => data.filter(d =>
    (category === "전체" || d.category === category) &&
    (region === "전체" || d.region === region) &&
    (!search || `${d.noticeNo} ${d.agency} ${d.region}`.toLowerCase().includes(search.toLowerCase()))
  ), [data, category, region, search]);

  const stats = useMemo(() => {
    const validRate = filtered.filter(d => d.awardRate > 0);
    const validParticipants = filtered.filter(d => d.participantCount > 0);
    const totalAward = filtered.reduce((s, d) => s + d.winningPrice, 0);
    return {
      count: filtered.length,
      participants: validParticipants.length ? validParticipants.reduce((s,d)=>s+d.participantCount,0) / validParticipants.length : 0,
      rate: validRate.length ? validRate.reduce((s,d)=>s+d.awardRate,0) / validRate.length : 0,
      amount: totalAward
    };
  }, [filtered]);

  const monthly = useMemo(() => {
    const map = new Map();
    filtered.forEach(d => {
      const m = d.procurementDate.match(/(\d{4})[-./]?(\d{1,2})/);
      if (!m) return;
      const key = `${m[1]}-${String(m[2]).padStart(2,"0")}`;
      if (!map.has(key)) map.set(key, { month: key, count: 0, avgRate: 0, rateCount: 0 });
      const item = map.get(key); item.count++;
      if (d.awardRate > 0) { item.avgRate += d.awardRate; item.rateCount++; }
    });
    return [...map.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(x=>({...x, avgRate: x.rateCount ? +(x.avgRate/x.rateCount).toFixed(2) : 0}));
  }, [filtered]);

  const byCategory = useMemo(() => {
    const map = new Map();
    filtered.forEach(d => map.set(d.category, (map.get(d.category) || 0) + 1));
    return [...map].map(([name,value])=>({name,value}));
  }, [filtered]);

  const byRegion = useMemo(() => {
    const map = new Map();
    filtered.forEach(d => map.set(d.region, (map.get(d.region) || 0) + 1));
    return [...map].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count).slice(0,8);
  }, [filtered]);

  const onFile = (file) => {
    if (!file) return;
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: ({ data: rows, errors }) => {
        const cleaned = rows.map(normalizeRow).filter(r => r.noticeNo || r.agency);
        if (!cleaned.length) { alert("데이터를 읽지 못했습니다. CSV의 첫 행에 열 이름이 있는지 확인해 주세요."); return; }
        setData(cleaned); setSource(`업로드: ${file.name}`);
        setCategory("전체"); setRegion("전체"); setSearch("");
        if (errors.length) console.warn("CSV parsing warnings:", errors);
      },
      error: () => alert("CSV 파일을 읽는 중 오류가 발생했습니다.")
    });
  };

  const reset = () => { setData(sampleData); setSource("샘플 데이터"); setCategory("전체"); setRegion("전체"); setSearch(""); };
  const exportCsv = () => {
    const csv = Papa.unparse(filtered);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = "procure-insight-filtered.csv"; a.click(); URL.revokeObjectURL(url);
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Database size={21}/></div><div><b>PROCURE</b><span>INSIGHT</span></div></div>
      <div className="side-label">ANALYTICS</div>
      <div className="nav-item active"><ChartNoAxesCombined size={18}/> 종합 대시보드</div>
      <div className="nav-item"><Users size={18}/> 경쟁률 분석</div>
      <div className="nav-item"><Trophy size={18}/> 낙찰률 분석</div>
      <div className="nav-item"><Building2 size={18}/> 기관·지역 분석</div>
      <div className="side-bottom"><div className="status-dot"/> 데이터 분석 모드<br/><small>CSV 업로드 지원</small></div>
    </aside>

    <main className="main">
      <header className="header"><div><div className="eyebrow">PUBLIC PROCUREMENT DATA</div><h1>조달시장 종합 분석</h1><p>나라장터 입찰 데이터를 한눈에 분석합니다.</p></div>
        <div className="header-actions"><span className="source-pill"><span className="status-dot"/> {source}</span><button className="btn secondary" onClick={reset}><RefreshCw size={15}/> 초기화</button></div>
      </header>

      <section className="upload-banner">
        <div className="upload-icon"><FileUp size={22}/></div><div className="upload-copy"><b>나만의 조달 데이터로 분석하기</b><span>CSV 파일을 업로드하면 지표와 그래프가 자동으로 갱신됩니다.</span></div>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={e=>onFile(e.target.files?.[0])}/>
        <button className="btn primary" onClick={()=>fileRef.current?.click()}><FileUp size={16}/> CSV 업로드</button>
      </section>

      <section className="filters">
        <div className="filter-title"><Filter size={16}/> 데이터 필터</div>
        <select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(x=><option key={x}>{x}</option>)}</select>
        <select value={region} onChange={e=>setRegion(e.target.value)}>{regions.map(x=><option key={x}>{x}</option>)}</select>
        <div className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="공고번호·기관·지역 검색"/></div>
        <button className="btn export" onClick={exportCsv}><Download size={15}/> 결과 내보내기</button>
      </section>

      <section className="stats-grid">
        <StatCard icon={Activity} label="분석 대상 공고" value={`${stats.count.toLocaleString()}건`} note="현재 필터 기준"/>
        <StatCard icon={Users} label="평균 참여업체 수" value={`${stats.participants.toFixed(1)}개`} note="참여업체 수 입력 건 기준"/>
        <StatCard icon={Trophy} label="평균 낙찰률" value={`${stats.rate.toFixed(2)}%`} note="낙찰률 데이터 입력 건 기준"/>
        <StatCard icon={ChartNoAxesCombined} label="총 낙찰금액" value={money(stats.amount)} note="낙찰금액 합계"/>
      </section>

      <section className="chart-grid">
        <div className="panel wide"><div className="panel-head"><div><h2>월별 입찰공고 추이</h2><p>공고일 기준 월별 데이터 건수</p></div><span className="chart-tag">MONTHLY TREND</span></div>
          {monthly.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#253247"/><XAxis dataKey="month" tick={{fill:"#8795aa",fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#8795aa",fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"#111d30",border:"1px solid #2a3a52",borderRadius:10,color:"#fff"}}/><Bar dataKey="count" name="공고 건수" fill="#5b8def" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div> : <Empty/>}
        </div>
        <div className="panel"><div className="panel-head"><div><h2>업무 유형별 비중</h2><p>공고 건수 기준</p></div></div>
          {byCategory.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>{byCategory.map((x,i)=><Cell key={x.name} fill={COLORS[i%COLORS.length]}/>)}</Pie><Tooltip contentStyle={{background:"#111d30",border:"1px solid #2a3a52",borderRadius:10,color:"#fff"}}/><Legend formatter={v=><span style={{color:"#aab6c8",fontSize:12}}>{v}</span>}/></PieChart></ResponsiveContainer></div> : <Empty/>}
        </div>
        <div className="panel"><div className="panel-head"><div><h2>월별 평균 낙찰률</h2><p>낙찰률 데이터가 있는 공고 기준</p></div></div>
          {monthly.some(x=>x.avgRate>0) ? <div className="chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#253247"/><XAxis dataKey="month" tick={{fill:"#8795aa",fontSize:10}} axisLine={false} tickLine={false}/><YAxis domain={["auto","auto"]} tick={{fill:"#8795aa",fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"#111d30",border:"1px solid #2a3a52",borderRadius:10,color:"#fff"}}/><Line type="monotone" dataKey="avgRate" name="평균 낙찰률(%)" stroke="#25b99a" strokeWidth={3} dot={{r:3,fill:"#25b99a"}}/></LineChart></ResponsiveContainer></div> : <Empty/>}
        </div>
        <div className="panel"><div className="panel-head"><div><h2>지역별 공고 현황</h2><p>공고 건수 상위 지역</p></div><MapPinned size={18} color="#8795aa"/></div>
          {byRegion.length ? <div className="region-list">{byRegion.map((x,i)=><div className="region-row" key={x.name}><span className="rank">{String(i+1).padStart(2,"0")}</span><span className="region-name">{x.name}</span><div className="bar-track"><div className="bar-fill" style={{width:`${x.count/Math.max(...byRegion.map(v=>v.count))*100}%`}}/></div><b>{x.count}</b></div>)}</div> : <Empty/>}
        </div>
      </section>

      <section className="panel table-panel"><div className="panel-head"><div><h2>입찰 데이터 미리보기</h2><p>필터가 적용된 데이터 {filtered.length.toLocaleString()}건</p></div><span className="chart-tag">DATA TABLE</span></div>
        <div className="table-wrap"><table><thead><tr><th>공고번호</th><th>공고일</th><th>업무구분</th><th>지역</th><th>수요기관</th><th>참여업체</th><th>낙찰률</th><th>낙찰금액</th></tr></thead>
          <tbody>{filtered.slice(0,12).map((d,i)=><tr key={`${d.noticeNo}-${i}`}><td className="mono">{d.noticeNo}</td><td>{d.procurementDate || "-"}</td><td><span className="type-chip">{d.category}</span></td><td>{d.region}</td><td>{d.agency}</td><td>{d.participantCount ? `${d.participantCount}개` : "-"}</td><td>{d.awardRate ? `${d.awardRate.toFixed(2)}%` : "-"}</td><td>{d.winningPrice ? money(d.winningPrice) : "-"}</td></tr>)}</tbody>
        </table>{!filtered.length && <Empty/>}</div>
        {filtered.length>12 && <div className="table-foot">화면에는 처음 12건만 표시됩니다. 전체 결과는 CSV로 내보낼 수 있습니다.</div>}
      </section>
      <footer>PROCURE INSIGHT <span>·</span> 데이터 기반 공공조달 분석 도구 <span>·</span> MVP v1.0</footer>
    </main>
  </div>;
}

function Empty() { return <div className="empty">표시할 데이터가 없습니다. 필터를 변경하거나 데이터를 업로드해 주세요.</div>; }
