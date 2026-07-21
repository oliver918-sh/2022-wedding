"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

import scores from "@/data/scores.json";
import { parseScoreRecords } from "@/lib/score-dataset";
import { filterScores, getFilterOptions, getLatestEvent } from "@/lib/score-query";
import type { ScoreRecord } from "@/lib/score-types";

const records = parseScoreRecords(scores);
const options = getFilterOptions(records);
const latestEvent = getLatestEvent(records);

function displayScore(record: ScoreRecord): string | number {
  return record.score === null ? "" : record.score;
}

function formatEventDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}

export default function Home() {
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [person, setPerson] = useState("");
  const [location, setLocation] = useState("");

  const hasFilters = Boolean(year || month || person.trim() || location.trim());
  const visibleRecords = useMemo(
    () => hasFilters
      ? filterScores(records, {
          year: year ? Number(year) : undefined,
          month: month ? Number(month) : undefined,
          person,
          location,
        })
      : latestEvent?.records ?? [],
    [hasFilters, location, month, person, year],
  );

  const resetFilters = () => {
    setYear("");
    setMonth("");
    setPerson("");
    setLocation("");
  };

  const latestLocation = latestEvent?.records[0]?.location ?? "未标明";

  return (
    <>
      <header className="hero">
        <Image
          className="hero-photo"
          src="/team.jpg"
          alt="上海佘山周末队队友聚会合影"
          fill
          priority
          sizes="100vw"
        />
        <div className="hero-shade" aria-hidden="true" />
        <div className="nav">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">佘</span>
            <span>上海佘山周末队</span>
          </div>
          <span className="brand-en">SHESHAN WEEKEND GOLF TEAM</span>
        </div>
        <div className="hero-copy">
          <p className="eyebrow">自 2011 · 周末相聚 · 以球会友</p>
          <h1 id="page-title">
            一起挥杆，一起走过。<br />
            每一场，都是我们的故事。
          </h1>
          <p className="intro">
            从多年前的相聚到今天的新赛，在这里重温队友们共同留下的每一次成绩与回忆。
          </p>
        </div>
      </header>

      <main aria-labelledby="page-title">
        <section className="search-card" aria-labelledby="filter-title">
          <div className="search-head">
            <h2 id="filter-title">查询历史成绩</h2>
            <p>已收录 {options.years.at(-1)}–{options.years[0]} 年历史成绩</p>
          </div>
          <div className="filters">
            <div className="field">
              <label htmlFor="year">年份</label>
              <select id="year" value={year} onChange={(event) => setYear(event.target.value)}>
                <option value="">全部年份</option>
                {options.years.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="month">月份</label>
              <select id="month" value={month} onChange={(event) => setMonth(event.target.value)}>
                <option value="">全部月份</option>
                {options.months.map((value) => <option key={value} value={value}>{value} 月</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="person">人名</label>
              <input
                id="person"
                list="people"
                value={person}
                onChange={(event) => setPerson(event.target.value)}
                placeholder="输入队友姓名"
              />
              <datalist id="people">
                {options.people.map((value) => <option key={value} value={value} />)}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="location">地点</label>
              <input
                id="location"
                list="locations"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="输入球场名称"
              />
              <datalist id="locations">
                {options.locations.map((value) => <option key={value} value={value} />)}
              </datalist>
            </div>
            <button className="reset-button" type="button" onClick={resetFilters} disabled={!hasFilters}>
              清空筛选
            </button>
          </div>
        </section>

        <section className="results" aria-labelledby="results-title">
          <div className="section-title">
            <div>
              <p className="section-kicker">{hasFilters ? "ARCHIVE SEARCH" : "LATEST EVENT"}</p>
              <h2 id="results-title">{hasFilters ? "查询结果" : "最近成绩"}</h2>
            </div>
            <p aria-live="polite">
              {hasFilters
                ? `找到 ${visibleRecords.length} 条记录`
                : latestEvent
                  ? `${formatEventDate(latestEvent.date)} · ${latestLocation} · ${latestEvent.records.length} 人`
                  : "暂无成绩"}
            </p>
          </div>

          {visibleRecords.length > 0 ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">年份</th>
                    <th scope="col">月份</th>
                    <th scope="col">人名</th>
                    <th scope="col">成绩</th>
                    <th scope="col">地点</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRecords.map((record) => (
                    <tr key={`${record.eventId}-${record.person}`}>
                      <td data-label="年份">{record.year}</td>
                      <td data-label="月份">{record.month} 月</td>
                      <td className="person" data-label="人名">
                        <span>{record.person}</span>
                        {record.rank !== null ? (
                          <span className="rank" aria-label={`第 ${record.rank} 名`}>{record.rank}</span>
                        ) : null}
                      </td>
                      <td
                        className={`score${record.score === "未完成" ? " unfinished" : ""}`}
                        data-label="成绩"
                      >
                        {displayScore(record)}
                      </td>
                      <td className="place" data-label="地点">{record.location ?? "未标明"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="no-results" role="status">
              <span aria-hidden="true">○</span>
              <h3>没有找到符合条件的成绩</h3>
              <p>试试清空筛选，或换一个年份、人名或地点。</p>
              <button type="button" onClick={resetFilters}>查看最近成绩</button>
            </div>
          )}
        </section>

        <footer>
          <strong>上海佘山周末队</strong>
          <span aria-hidden="true"> · </span>
          每一场，都是我们的故事。
        </footer>
      </main>
    </>
  );
}
