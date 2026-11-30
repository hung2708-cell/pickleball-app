/* =========================================================
   js/pro.js — GÓI NÂNG CẤP SPORTCONNECT PRO (v36)
   1. Thông tin giải đấu, banner, lịch khai mạc và thư viện ảnh
   2. Bảng điều khiển BTC, livestream OBS và BXH Điểm trình CLB (Elo)
   ========================================================= */
window.PB = window.PB || {};

PB.pro = {
  obsCourt: null,
  countdownInterval: null,

  ensureData() {
    const d = PB.state.data;
    if (!d) return;
    if (!d.info) {
      d.info = { banner: "", subtitle: "", announcement: "", startTime: "", sponsors: [], gallery: [] };
    }
    if (typeof d.info.startTime !== "string") d.info.startTime = "";
    if (!Array.isArray(d.info.sponsors)) d.info.sponsors = [];
    if (!Array.isArray(d.info.gallery)) d.info.gallery = [];
    if (!Array.isArray(d.clubRanking)) d.clubRanking = [];
  },

  compressImage(file, maxWidth = 1000, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  copyText(txt, label = "Đã sao chép!") {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => PB.app.toast(label)).catch(() => PB.ui.alert(txt, label));
    } else {
      PB.ui.alert(txt, label);
    }
  },

  // =========================================================
  // 1. THÔNG TIN GIẢI ĐẤU CÔNG KHAI
  // =========================================================
  renderPublicInfo() {
    const el = document.getElementById("proPublicInfoSection");
    if (!el || !PB.state.data) return;
    this.ensureData();
    this.renderTournamentRegulations();
    const d = PB.state.data;
    const info = d.info;
    const hasBanner = !!(info.banner && info.banner.trim());
    const hasGallery = info.gallery.length > 0;
    const hasSponsors = info.sponsors.length > 0;

    const curTeams = d.teams.length;
    const liveCount = d.matches.filter((match) => match.status === "live").length;
    const finishedCount = d.matches.filter((match) => match.status === "finished").length;
    const statusLabel = liveCount
      ? `● ${liveCount} TRẬN ĐANG THI ĐẤU`
      : d.matches.length && finishedCount === d.matches.length
        ? "GIẢI ĐÃ KẾT THÚC"
        : finishedCount
          ? "GIẢI ĐANG DIỄN RA"
          : "SẮP DIỄN RA";
    const eventDate = info.startTime ? new Date(info.startTime) : null;
    const eventDateLabel = eventDate && !Number.isNaN(eventDate.getTime())
      ? eventDate.toLocaleString("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      })
      : "";
    const formatLabel = PB.rules.getFormatSummary(d.settings);

    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="sc-hero-card">
        <div class="sc-hero-cover ${hasBanner ? "has-img" : ""}" ${hasBanner ? `style="background-image:url('${PB.app.escape(info.banner)}')"` : ""}>
          <div class="sc-hero-overlay">
            <div class="sc-hero-top-badges">
              <span class="sc-status-pill ${liveCount ? "open" : "closed"}">${statusLabel}</span>
              <span class="sc-team-count-pill">${curTeams} đội tham dự</span>
            </div>
            <div class="sc-hero-title-block">
              <h2>${PB.app.escape(d.tournamentName)}</h2>
              <div class="sc-event-meta">
                <span class="${eventDateLabel ? "" : "is-pending"}"><strong>Thời gian</strong>${eventDateLabel ? PB.app.escape(eventDateLabel) : "Chưa cập nhật"}</span>
                <span class="${info.subtitle ? "" : "is-pending"}"><strong>Địa điểm</strong>${info.subtitle ? PB.app.escape(info.subtitle) : "Chưa cập nhật"}</span>
                <span><strong>Thể thức</strong>${PB.app.escape(formatLabel)}</span>
                <span><strong>Số sân</strong>${Number(d.settings.numCourts) || 4} sân</span>
              </div>
            </div>
          </div>
        </div>

        ${eventDateLabel || info.announcement ? `
          <div class="sc-hero-body">
            ${eventDateLabel ? `<div id="scCountdownBox" class="sc-countdown-box"></div>` : ""}
            ${info.announcement ? `
              <div class="sc-announcement-box">
                <div class="sc-ann-title">Thông báo & Điều lệ BTC</div>
                <div class="sc-ann-text">${PB.app.escape(info.announcement).replace(/\n/g, "<br/>")}</div>
              </div>
            ` : ""}
          </div>
        ` : ""}

        ${hasSponsors ? `
          <div class="pro-sponsors-bar">
            <span class="pro-bar-label">Nhà tài trợ:</span>
            <div class="pro-sponsors-list">
              ${info.sponsors.map((s) => `
                <div class="pro-sponsor-pill">
                  ${s.logo ? `<img src="${PB.app.escape(s.logo)}" alt="${PB.app.escape(s.name)}" />` : ""}
                  <span>${PB.app.escape(s.name)}</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        ${hasGallery ? `
          <div class="pro-gallery-strip">
            ${info.gallery.map((g, idx) => `
              <div class="pro-gallery-item" onclick="PB.pro.openLightbox(${idx})">
                <img src="${PB.app.escape(g.url)}" alt="${PB.app.escape(g.caption || "Ảnh giải")}" loading="lazy" />
                ${g.caption ? `<div class="pro-gallery-cap">${PB.app.escape(g.caption)}</div>` : ""}
              </div>
            `).join("")}
          </div>
        ` : ""}
      </div>
      ${!(d.matches && d.matches.length) ? `
        <div class="card" style="margin-top:12px;">
          <div class="section-header" style="margin-bottom:8px;">
            <h3>Thông tin giải đấu</h3>
            <span class="badge badge-serieA">${d.settings.category === "doubles" ? "Đánh Đôi" : "Đồng đội"}</span>
          </div>
          <div class="sc-bank-ticket" style="margin-top:0;">
            <div class="sc-bank-row"><span>Thể thức tính điểm</span><strong>${PB.app.escape(formatLabel)}</strong></div>
            <div class="sc-bank-row"><span>Số sân thi đấu</span><strong>${d.settings.numCourts || 4} sân</strong></div>
            <div class="sc-bank-row"><span>Số đội tham dự</span><strong>${curTeams} đội</strong></div>
          </div>
          ${d.teams.length ? `
            <div style="margin-top:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
                <span class="muted" style="font-size:0.76rem;font-weight:800;">ĐỘI THAM DỰ (${d.teams.length})</span>
              </div>
              <div class="sc-public-roster">
                ${d.teams.map((t, idx) => `
                  <div class="sc-roster-row">
                    <div class="sc-roster-name">
                      <strong>${idx + 1}. ${PB.app.escape(t.name)}</strong>
                      ${t.club ? `<span class="muted" style="font-size:0.74rem;"> • ${PB.app.escape(t.club)}</span>` : ""}
                    </div>
                    <span class="badge badge-wait">${t.group ? `Bảng ${PB.app.escape(t.group)}` : "Chưa chia bảng"}</span>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      ` : ""}
    `;
    this.startCountdown(eventDateLabel ? info.startTime : "");
  },

  renderTournamentRegulations() {
    const el = document.getElementById("tournamentRegulationsSection");
    if (!el || !PB.state.data) return;
    const text = PB.state.data.tournamentRegulations || "";
    el.innerHTML = text.trim() ? `
      <details class="tournament-regulations">
        <summary>
          <span class="rules-summary-title">Điều lệ thi đấu</span>
          <span class="rules-summary-hint">Thể thức • tính điểm • luật áp dụng</span>
        </summary>
        <div class="tournament-regulations-body">${PB.app.escape(text).replace(/\n/g, "<br>")}</div>
      </details>
    ` : "";
  },

  startCountdown(startTimeStr) {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    if (!startTimeStr) return;
    const targetMs = new Date(startTimeStr).getTime();
    if (isNaN(targetMs)) return;

    const update = () => {
      const box = document.getElementById("scCountdownBox");
      if (!box) return;
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        box.innerHTML = `<div class="sc-cd-live">🔥 GIẢI ĐẤU ĐANG DIỄN RA</div>`;
        if (this.countdownInterval) { clearInterval(this.countdownInterval); this.countdownInterval = null; }
        return;
      }
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      const pad = (n) => String(n).padStart(2, "0");
      box.innerHTML = `
        <div class="sc-cd-label">Đếm ngược đến giờ khai mạc</div>
        <div class="sc-cd-grid">
          <div class="sc-cd-cell"><strong>${pad(days)}</strong><span>Ngày</span></div>
          <div class="sc-cd-cell"><strong>${pad(hours)}</strong><span>Giờ</span></div>
          <div class="sc-cd-cell"><strong>${pad(mins)}</strong><span>Phút</span></div>
          <div class="sc-cd-cell"><strong>${pad(secs)}</strong><span>Giây</span></div>
        </div>
      `;
    };
    update();
    this.countdownInterval = setInterval(update, 1000);
  },

  openCheckInModal() {
    this.ensureData();
    const teams = PB.state.data.teams || [];
    if (!teams.length) {
      return PB.ui.alert("Chưa có đội/VĐV chính thức nào trong danh sách để check-in.", "Check-in đến sân");
    }
    const checkedCount = teams.filter((t) => t.checkedIn).length;
    PB.app.openInfoModal(
      `Check-in đến sân (${checkedCount}/${teams.length})`,
      `
        <p class="muted" style="margin:0 0 10px;">Bấm vào tên đội/VĐV của bạn để báo đã có mặt tại sân thi đấu:</p>
        <div class="ios27-picker-list" style="padding:0;max-height:52vh;">
          ${teams.map((t, idx) => `
            <button type="button" class="ios27-picker-item ${t.checkedIn ? "active" : ""}" onclick="PB.pro.toggleCheckIn('${t.id}', true)">
              <div>
                <div>${idx + 1}. ${PB.app.escape(t.name)}</div>
                <div class="muted" style="font-size:0.74rem;">
                  ${t.checkedIn ? `✓ Đã có mặt tại sân${t.checkedInAt ? " (" + PB.app.escape(t.checkedInAt) + ")" : ""}` : "Chưa check-in"}
                </div>
              </div>
              <span class="ios27-picker-check">${t.checkedIn ? "✓" : ""}</span>
            </button>
          `).join("")}
        </div>
      `
    );
  },

  toggleCheckIn(teamId, reopenModal = false) {
    const t = PB.state.data.teams.find((x) => x.id === teamId);
    if (!t) return;
    t.checkedIn = !t.checkedIn;
    t.checkedInAt = t.checkedIn ? new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "";
    PB.state.save();
    PB.app.toast(t.checkedIn ? `✓ ${t.name} đã check-in đến sân!` : `Đã hủy check-in của ${t.name}`);
    if (reopenModal) this.openCheckInModal();
  },

  openLightbox(idx) {
    this.ensureData();
    const g = PB.state.data.info.gallery[idx];
    if (!g) return;
    PB.app.openInfoModal(
      g.caption || "Ảnh giải đấu",
      `<div class="text-center"><img src="${PB.app.escape(g.url)}" style="max-width:100%;border-radius:14px;" /></div>`
    );
  },

  // =========================================================
  // 3. KHUNG TỶ SỐ LIVESTREAM (OBS OVERLAY - NỀN TRONG SUỐT)
  // =========================================================
  checkObsMode() {
    const params = new URLSearchParams(window.location.search);
    const obs = params.get("obs");
    if (!obs) return false;
    this.obsCourt = obs;
    document.body.classList.add("obs-mode");
    return true;
  },

  renderObsOverlay() {
    if (!this.obsCourt || !PB.state.data) return;
    const el = document.getElementById("obsOverlay");
    if (!el) return;
    el.classList.remove("hidden");

    const matches = PB.state.data.matches || [];
    let m = null;
    if (this.obsCourt === "live") {
      m = matches.find((x) => x.status === "live");
    } else {
      m = matches.find((x) => String(x.court) === String(this.obsCourt) && x.status === "live")
       || matches.find((x) => String(x.court) === String(this.obsCourt) && x.status === "pending");
    }

    if (!m) {
      el.innerHTML = `
        <div class="obs-bug">
          <div class="obs-head">
            <img src="logo.png" class="obs-logo" alt="" />
            <span>${PB.app.escape(PB.state.data.tournamentName)} • Sân ${PB.app.escape(this.obsCourt)}</span>
          </div>
          <div class="obs-wait">Chờ trận đấu tiếp theo...</div>
        </div>
      `;
      return;
    }

    let nameA = PB.state.getTeamName(m.teamA);
    let nameB = PB.state.getTeamName(m.teamB);
    let sA = m.scoreA, sB = m.scoreB, srv = m.server, srvNum = m.serverNum;
    let subLabel = m.roundName;

    if (m.matchType === "team" && Array.isArray(m.subMatches)) {
      const liveSub = m.subMatches.find((s) => s.status === "live") || m.subMatches[0];
      if (liveSub) {
        nameA = (liveSub.playersA || []).filter(Boolean).join(" / ") || nameA;
        nameB = (liveSub.playersB || []).filter(Boolean).join(" / ") || nameB;
        sA = liveSub.scoreA; sB = liveSub.scoreB; srv = liveSub.server; srvNum = liveSub.serverNum;
        subLabel = `${m.roundName} • ${liveSub.label} (${m.scoreA}-${m.scoreB})`;
      }
    }

    el.innerHTML = `
      <div class="obs-bug">
        <div class="obs-head">
          <img src="logo.png" class="obs-logo" alt="" />
          <span class="obs-title">${PB.app.escape(subLabel)}</span>
          <span class="obs-court-tag">SÂN ${m.court || this.obsCourt}</span>
        </div>
        <div class="obs-row ${srv === "A" ? "is-srv" : ""}">
          <span class="obs-dot">${srv === "A" ? "●" : ""}</span>
          <span class="obs-name">${PB.app.escape(nameA)}</span>
          <span class="obs-srvnum">${srv === "A" && srvNum ? "T" + srvNum : ""}</span>
          <span class="obs-score">${sA}</span>
        </div>
        <div class="obs-row ${srv === "B" ? "is-srv" : ""}">
          <span class="obs-dot">${srv === "B" ? "●" : ""}</span>
          <span class="obs-name">${PB.app.escape(nameB)}</span>
          <span class="obs-srvnum">${srv === "B" && srvNum ? "T" + srvNum : ""}</span>
          <span class="obs-score">${sB}</span>
        </div>
      </div>
    `;
  },

  copyObsLink(courtNum) {
    const base = window.location.origin + window.location.pathname;
    const url = `${base}?obs=${courtNum}`;
    this.copyText(url, `Đã chép link OBS Sân ${courtNum}!`);
  },

  // =========================================================
  // 4. BXH ĐIỂM TRÌNH CLB (ELO PICKLEBALL)
  // =========================================================
  renderClubRanking() {
    const el = document.getElementById("standingsRankingView");
    if (!el || !PB.state.data) return;
    this.ensureData();
    const list = [...PB.state.data.clubRanking].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));

    el.innerHTML = `
      <div class="card">
        <div class="section-header">
          <h3>Bảng Xếp Hạng Trình CLB (Tích lũy)</h3>
          <span class="muted">Cập nhật theo kết quả các giải đấu</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>#</th><th>VĐV / Cặp đấu</th><th>CLB</th><th>Trận</th><th>Thắng-Thua</th><th>Điểm trình</th></tr>
            </thead>
            <tbody>
              ${list.length ? list.map((p, idx) => `
                <tr class="${idx < 3 ? "qualify-a" : ""}">
                  <td><strong>${idx + 1}</strong></td>
                  <td><strong>${PB.app.escape(p.name)}</strong></td>
                  <td>${PB.app.escape(p.club || "-")}</td>
                  <td>${p.matches || 0}</td>
                  <td>${p.wins || 0} - ${p.losses || 0}</td>
                  <td><strong style="color:var(--primary);font-size:1rem;">${Number(p.rating || 3.0).toFixed(2)}</strong></td>
                </tr>
              `).join("") : `<tr><td colspan="6" class="muted text-center">Chưa có dữ liệu điểm trình. BTC vào Quản lý → Ảnh, QR & Pro để chốt điểm trình sau giải.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  async applyTournamentRatings() {
    this.ensureData();
    const finished = PB.state.data.matches.filter((m) => m.status === "finished" && !m.ratingApplied && (m.winner === "A" || m.winner === "B"));
    if (!finished.length) {
      return PB.ui.alert("Không có trận đấu mới kết thúc nào chưa được tính điểm trình.", "Đã cập nhật hết");
    }
    if (!(await PB.ui.confirm(`Tính điểm trình (Elo Pickleball) cho ${finished.length} trận đấu đã kết thúc?`, "Chốt điểm trình giải"))) return;

    const findOrCreate = (teamId) => {
      const t = PB.state.getTeam(teamId);
      const name = t ? t.name : PB.state.getTeamName(teamId);
      let rec = PB.state.data.clubRanking.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (!rec) {
        rec = {
          id: "P_" + Date.now() + "_" + Math.floor(Math.random() * 999),
          name,
          club: t?.club || "",
          rating: parseFloat(t?.rating) || 3.0,
          wins: 0, losses: 0, matches: 0
        };
        PB.state.data.clubRanking.push(rec);
      }
      return rec;
    };

    const K = 0.16;
    finished.forEach((m) => {
      const pA = findOrCreate(m.teamA);
      const pB = findOrCreate(m.teamB);
      const expA = 1 / (1 + Math.pow(10, (pB.rating - pA.rating)));
      const actA = m.winner === "A" ? 1 : 0;
      const delta = K * (actA - expA);
      pA.rating = Math.max(2.0, Math.min(6.5, Number((pA.rating + delta).toFixed(2))));
      pB.rating = Math.max(2.0, Math.min(6.5, Number((pB.rating - delta).toFixed(2))));
      pA.matches++; pB.matches++;
      if (m.winner === "A") { pA.wins++; pB.losses++; } else { pB.wins++; pA.losses++; }
      m.ratingApplied = true;
    });

    PB.state.save();
    PB.app.toast(`Đã chốt điểm trình cho ${finished.length} trận đấu!`);
  },

  // =========================================================
  // 5. THANH DASHBOARD BAN TỔ CHỨC
  // =========================================================
  renderAdminDashboardHeader() {
    const el = document.getElementById("adminDashboardHeader");
    if (!el || !PB.state.data) return;
    this.ensureData();
    const d = PB.state.data;
    const doneMatches = d.matches.filter((m) => m.status === "finished").length;
    const liveMatches = d.matches.filter((m) => m.status === "live").length;
    const groupCount = new Set(d.teams.map((team) => team.group).filter(Boolean)).size;

    el.innerHTML = `
      <div class="sc-admin-banner">
        <div class="sc-admin-profile">
          <div class="sc-admin-avatar"><img src="logo.png" alt="" /></div>
          <div>
            <div class="sc-admin-title">Quản trị viên giải đấu</div>
            <div class="sc-admin-sub">${PB.app.escape(d.tournamentName)} • BTC nhập VĐV và chia bảng</div>
          </div>
        </div>
        <button class="btn btn-sm btn-secondary" onclick="PB.app.logout()">Đăng xuất</button>
      </div>
      <div class="sc-admin-kpi-grid">
        <div class="sc-kpi-card" onclick="PB.admin.switchSubTab('teams')">
          <div class="sc-kpi-lbl">Đội tham dự</div>
          <div class="sc-kpi-val">${d.teams.length}</div>
        </div>
        <div class="sc-kpi-card" onclick="PB.admin.switchSubTab('teams')">
          <div class="sc-kpi-lbl">Số bảng</div>
          <div class="sc-kpi-val">${groupCount}</div>
        </div>
        <div class="sc-kpi-card" onclick="PB.admin.switchSubTab('schedule')">
          <div class="sc-kpi-lbl">Đang thi đấu</div>
          <div class="sc-kpi-val ${liveMatches ? "accent-live" : ""}">${liveMatches}</div>
        </div>
        <div class="sc-kpi-card" onclick="PB.admin.switchSubTab('schedule')">
          <div class="sc-kpi-lbl">Tiến độ trận</div>
          <div class="sc-kpi-val">${doneMatches}/${d.matches.length}</div>
        </div>
      </div>
    `;
  },

  renderAdminProSub() {
    const el = document.getElementById("admin-sub-pro");
    if (!el || !PB.state.data) return;
    this.ensureData();
    const info = PB.state.data.info;
    const numCourts = Number(PB.state.data.settings.numCourts) || 4;

    el.innerHTML = `
      <div class="card">
        <div class="section-header">
          <h3>Điều lệ thi đấu</h3>
          <span class="badge badge-serieA">Theo tài liệu BTC</span>
        </div>
        <p class="muted" style="margin-top:0;">Nội dung này được hiển thị công khai cho VĐV và trọng tài.</p>
        <textarea id="proTournamentRegulations" rows="14">${PB.app.escape(PB.state.data.tournamentRegulations || "")}</textarea>
        <button class="btn btn-primary mt-12" onclick="PB.pro.saveTournamentRegulations()">Lưu điều lệ</button>
      </div>

      <!-- ĐĂNG BANNER, THÔNG TIN & ẢNH GIẢI -->
      <div class="card">
        <h3>Đăng Banner, Thông tin & Ảnh giải đấu</h3>
        <div class="form-group">
          <label>Ảnh Banner đầu trang (tự động nén nhẹ)</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input type="file" accept="image/*" class="input-sm" style="flex:1;" onchange="PB.pro.onUploadBanner(this)" />
            ${info.banner ? `<button class="btn btn-sm btn-danger" onclick="PB.pro.removeBanner()">Xóa Banner</button>` : ""}
          </div>
          ${info.banner ? `<img src="${PB.app.escape(info.banner)}" style="margin-top:8px;max-height:140px;border-radius:10px;max-width:100%;object-fit:cover;" />` : ""}
        </div>
        <div class="form-grid" style="margin-bottom:10px;">
          <div class="form-group" style="margin-bottom:0;">
            <label>Giờ khai mạc (Đếm ngược)</label>
            <input type="datetime-local" id="proStartTime" class="input" value="${PB.app.escape(info.startTime || "")}" />
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label>Địa điểm sân / Ghi chú ngắn</label>
            <input type="text" id="proSubtitle" class="input" value="${PB.app.escape(info.subtitle)}" placeholder="VD: Cụm sân Pickleball Cao Bằng" />
          </div>
        </div>
        <div class="form-group">
          <label>Thông báo / Điều lệ / Cơ cấu giải thưởng</label>
          <textarea id="proAnnouncement" rows="3" placeholder="Nhập thông báo BTC, cơ cấu giải thưởng, lưu ý cho VĐV...">${PB.app.escape(info.announcement)}</textarea>
        </div>
        <button class="btn btn-primary" onclick="PB.pro.saveInfoText()">Lưu thông tin giải</button>

        <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;" />

        <div class="form-group">
          <label>Thư viện ảnh giải đấu (${info.gallery.length} ảnh)</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input type="text" id="proGalleryCap" class="input-sm" style="flex:1;" placeholder="Chú thích ảnh (tùy chọn)..." />
            <input type="file" accept="image/*" class="input-sm" onchange="PB.pro.onUploadGallery(this)" />
          </div>
          ${info.gallery.length ? `
            <div class="pro-gallery-strip" style="margin-top:8px;">
              ${info.gallery.map((g, i) => `
                <div class="pro-gallery-item" style="position:relative;">
                  <img src="${PB.app.escape(g.url)}" />
                  <button class="btn btn-sm btn-danger" style="position:absolute;top:4px;right:4px;padding:2px 6px;" onclick="PB.pro.removeGallery(${i})">✕</button>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>
      </div>

      <!-- 4. OBS LIVESTREAM & CHỐT ĐIỂM TRÌNH -->
      <div class="card">
        <h3>Livestream OBS & Điểm trình CLB</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          ${Array.from({ length: numCourts }, (_, i) => i + 1).map((c) => `
            <button class="btn btn-sm btn-secondary" onclick="PB.pro.copyObsLink(${c})">Link OBS Sân ${c}</button>
          `).join("")}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--border);">
          <span class="muted">BXH Trình CLB hiện có <strong>${PB.state.data.clubRanking.length}</strong> VĐV</span>
          <button class="btn btn-sm btn-warning" onclick="PB.pro.applyTournamentRatings()">Chốt điểm trình giải này (Elo)</button>
        </div>
      </div>
    `;
  },

  async onUploadBanner(input) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await this.compressImage(file, 1100, 0.72);
      this.ensureData();
      PB.state.data.info.banner = dataUrl;
      PB.state.save();
      PB.app.toast("Đã tải lên ảnh Banner!");
    } catch { PB.ui.alert("Không thể đọc file ảnh này."); }
  },

  removeBanner() {
    this.ensureData();
    PB.state.data.info.banner = "";
    PB.state.save();
    PB.app.toast("Đã xóa Banner");
  },

  async onUploadGallery(input) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await this.compressImage(file, 900, 0.7);
      const caption = (document.getElementById("proGalleryCap")?.value || "").trim();
      this.ensureData();
      PB.state.data.info.gallery.unshift({ url: dataUrl, caption });
      PB.state.save();
      PB.app.toast("Đã thêm ảnh vào thư viện giải!");
    } catch { PB.ui.alert("Không thể đọc file ảnh này."); }
  },

  removeGallery(idx) {
    this.ensureData();
    PB.state.data.info.gallery.splice(idx, 1);
    PB.state.save();
  },

  saveInfoText() {
    this.ensureData();
    PB.state.data.info.startTime = (document.getElementById("proStartTime")?.value || "").trim();
    PB.state.data.info.subtitle = (document.getElementById("proSubtitle")?.value || "").trim();
    PB.state.data.info.announcement = (document.getElementById("proAnnouncement")?.value || "").trim();
    PB.state.save();
    PB.app.toast("Đã lưu thông tin & giờ đếm ngược!");
  },

  saveTournamentRegulations() {
    PB.state.data.tournamentRegulations = document.getElementById("proTournamentRegulations")?.value || "";
    PB.state.save();
    PB.app.toast("Đã lưu điều lệ thi đấu!");
  },

};
