/* 单县一中资源站 · 共用脚本（从单页版 index.html 抽出，含多页面兼容层） */
// ========================================================================
        //  【多页面兼容层】
        //  1) PAGE_KEY：当前页面（由 <body data-page="..."> 决定）
        //  2) byId(id)：取不到元素时返回一个"空元素"代理，跨页面的初始化/渲染
        //     代码不会因为别的页面的节点不存在而报错
        //  3) switchPage()：本页存在目标容器则原地切换，否则跳转到对应 HTML
        // ========================================================================
        const PAGE_KEY = (document.body && document.body.dataset && document.body.dataset.page) || 'home';
        const PAGE_URLS = {
            home: 'index.html',
            forum: 'forum.html',
            messages: 'messages.html',
            files: 'files.html',
            ostracism: 'ostracism.html',
            admin: 'admin.html'
        };

        function makeStubElement() {
            const noop = function () {};
            const store = {
                style: {},
                dataset: {},
                classList: { add: noop, remove: noop, toggle: noop, replace: noop, contains: function () { return false; }, item: function () { return null; } },
                textContent: '',
                innerHTML: '',
                value: '',
                checked: false,
                disabled: false,
                hidden: false,
                files: [],
                children: [],
                length: 0
            };
            let proxy;
            const fn = function () { return proxy; };
            proxy = new Proxy(fn, {
                get: function (target, prop) {
                    if (prop === Symbol.toPrimitive) return function () { return ''; };
                    if (prop === 'then' || prop === 'toJSON') return undefined;
                    if (prop === 'toString' || prop === 'valueOf') return function () { return ''; };
                    if (Object.prototype.hasOwnProperty.call(store, prop)) return store[prop];
                    return proxy;
                },
                set: function (target, prop, value) { store[prop] = value; return true; },
                apply: function () { return proxy; },
                construct: function () { return proxy; }
            });
            return proxy;
        }

        const __stubCache = new Map();

        function byId(id) {
            const el = document.getElementById(id);
            if (el) return el;
            if (!__stubCache.has(id)) __stubCache.set(id, makeStubElement());
            return __stubCache.get(id);
        }

        function goToPage(url) {
            if (url) window.location.href = url;
        }

        function switchPage(pageId) {
            const targetId = 'page' + pageId.charAt(0).toUpperCase() + pageId.slice(1);
            const targetPage = document.getElementById(targetId);
            if (targetPage) {
                document.querySelectorAll('.page-container').forEach(el => el.classList.remove('active'));
                targetPage.classList.add('active');
                document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
                const navItem = document.querySelector('.nav-item[data-page="' + pageId + '"]');
                if (navItem) navItem.classList.add('active');
                const sidebar = document.getElementById('sidebar');
                if (sidebar) sidebar.classList.remove('open');
                const toggle = document.getElementById('sidebarToggle');
                if (toggle) toggle.innerHTML = '<i class="fas fa-bars"></i>';
                if (pageId === 'admin') {
                    const currentUser = getCurrentUser();
                    if (currentUser && isAdmin(currentUser)) openReviewPanel();
                }
                if (pageId === 'messages') renderMessages();
                if (pageId === 'ostracism') renderOstracism();
                return;
            }
            const url = PAGE_URLS[pageId];
            if (url) goToPage(url);
        }

        function initPageShell() {
            document.querySelectorAll('.nav-item[data-page]').forEach(el => {
                el.classList.toggle('active', el.dataset.page === PAGE_KEY);
            });

            if (PAGE_KEY === 'admin') {
                const currentUser = getCurrentUser();
                if (!currentUser || !isAdmin(currentUser)) {
                    showToast('⚠️ 需要管理员权限，正在返回主页', 'error', 2000);
                    setTimeout(() => { goToPage(PAGE_URLS.home); }, 900);
                    return;
                }
                try { openReviewPanel(); } catch (err) { console.warn('管理面板初始化失败:', err); }
            }

            if (PAGE_KEY === 'messages') {
                if (!isLoggedIn()) {
                    showToast('⚠️ 请先登录查看私信，正在返回主页', 'error', 2000);
                    setTimeout(() => { goToPage(PAGE_URLS.home); }, 900);
                    return;
                }
                Promise.resolve().then(() => renderMessages()).catch(err => console.warn('私信渲染失败:', err));
            }

            if (PAGE_KEY === 'ostracism') {
                Promise.resolve().then(() => renderOstracism()).catch(err => console.warn('陶片放逐渲染失败:', err));
            }

            if (PAGE_KEY === 'user') {
                Promise.resolve().then(() => renderUserDetail()).catch(err => console.warn('用户详情渲染失败:', err));
                const refreshBtn = byId('refreshUserBtn');
                if (refreshBtn && refreshBtn.addEventListener) {
                    refreshBtn.addEventListener('click', function () { renderUserDetail(); });
                }
            }
        }

        // ========================================================================
        //  【Supabase 配置】
        // ========================================================================
        const SUPABASE_URL = "https://diexeghcbvwfjagizdan.supabase.co";
        const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRpZXhlZ2hjYnZ3ZmphZ2l6ZGFuIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NzI3NjE2MiwiZXhwIjoyMTAyODUyMTYyfQ.tNEvE8-MUITjKmbaaUpBHlYzQaBI_wAOCnvqbe2SUcA";

        // ========================================================================
        //  【角色配置】
        // ========================================================================
        const OWNER_USER = "wenbo___";
        const OFFICIAL_USERS = ["单县一中资源站开发组", "单县一中资源站管理组"];
        const TEACHER_USERS = ["单县一中主任", "wql"];
        const VIP_USERS = ["TongVIP", "ACAC_100"];
        const ADMIN_USERS = ["wenbo___", "TerryGao_FireFly", "王彦锦", "单县一中主任", "陈韵如", "高正懿", "is_ware", "单县一中资源站开发组",
            "单县一中资源站管理组", "TTT", "U_BOTE", "xiemengxi", "lyx_2013", "BaiMi"
        ];
        const CATEGORIES = ['语文', '数学', '英语', '生物', '地理', '历史', '政治', '物理', '化学', '综合', '其他'];

        function isOwner(u) { return u === OWNER_USER; }

        function isOfficial(u) { return OFFICIAL_USERS.includes(u); }

        function isTeacher(u) { return TEACHER_USERS.includes(u); }

        function isAdmin(u) { return ADMIN_USERS.includes(u); }

        function isVip(u) { return VIP_USERS.includes(u); }

        function getRole(u) {
            if (isOwner(u)) return 'owner';
            if (isOfficial(u)) return 'official';
            if (isTeacher(u)) return 'teacher';
            if (isVip(u)) return 'vip';
            if (isAdmin(u)) return 'admin';
            return 'user';
        }

        let currentUserBanned = false;

        // ========================================================================
        //  【缓存系统】
        // ========================================================================
        const CACHE = {
            files: null,
            announcements: null,
            forumPosts: null,
            messages: null,
            users: null,
            ostracism: null,
            userBanned: null,
            timestamp: 0
        };
        const CACHE_DURATION = 30000;

        // ---- 跨页面缓存 ----
        // 多页面版每次跳页都会重新执行一遍脚本。这里把"侧边栏要用的数据"
        // 和"侧边栏当前的样子"存进 sessionStorage，切页面时直接复用，
        // 不用每跳一页就把文件/公告/帖子重新拉一遍，角标也不会先归零再跳回来。
        // sessionStorage 只属于当前标签页，关掉标签就没了。
        const PORTAL_DATA_KEY = 'sxyz_portal_data_v1';
        const PORTAL_UI_KEY = 'sxyz_portal_ui_v1';
        const PORTAL_CACHE_TTL = 5 * 60 * 1000; // 跨页面缓存有效期：5 分钟

        function isCacheValid() {
            return (Date.now() - CACHE.timestamp) < CACHE_DURATION;
        }

        function clearCache() {
            CACHE.files = null;
            CACHE.announcements = null;
            CACHE.forumPosts = null;
            CACHE.messages = null;
            CACHE.users = null;
            CACHE.ostracism = null;
            CACHE.userBanned = null;
            CACHE.timestamp = 0;
            try {
                sessionStorage.removeItem(PORTAL_DATA_KEY);
                sessionStorage.removeItem(PORTAL_UI_KEY);
            } catch (e) { /* 忽略 */ }
        }

        // 侧边栏里需要记住的节点，以及记住它的哪一部分
        const SIDEBAR_SNAPSHOT = {
            sidebarUsername: 'html',
            userAvatar: 'html',
            sidebarUserRole: 'text',
            loginStatusText: 'text',
            homeBadge: 'text',
            forumBadge: 'text',
            fileBadge: 'text',
            ostracismBadge: 'text',
            msgUnreadDot: 'text',
            msgBadge: 'text',
            navLogin: 'display',
            navLogout: 'display',
            navAdmin: 'display'
        };

        function readPortalCache(key) {
            try {
                const raw = sessionStorage.getItem(key);
                if (!raw) return null;
                const obj = JSON.parse(raw);
                if (!obj || typeof obj.savedAt !== 'number') return null;
                if (Date.now() - obj.savedAt > PORTAL_CACHE_TTL) {
                    sessionStorage.removeItem(key);
                    return null;
                }
                return obj;
            } catch (e) { return null; }
        }

        function savePortalData() {
            if (!CACHE.files && !CACHE.announcements && !CACHE.forumPosts) return;
            try {
                const payload = {
                    savedAt: Date.now(),
                    files: CACHE.files,
                    announcements: CACHE.announcements,
                    forumPosts: CACHE.forumPosts,
                    ostracism: CACHE.ostracism,
                    users: CACHE.users,
                    userBanned: CACHE.userBanned
                };
                const text = JSON.stringify(payload);
                if (text.length > 3 * 1024 * 1024) return; // 太大就不缓存，别撑爆 sessionStorage
                sessionStorage.setItem(PORTAL_DATA_KEY, text);
            } catch (e) { /* 隐私模式/超额时静默降级，不影响功能 */ }
        }

        function restorePortalData() {
            const cached = readPortalCache(PORTAL_DATA_KEY);
            if (!cached) return false;
            if (Array.isArray(cached.files)) CACHE.files = cached.files;
            if (Array.isArray(cached.announcements)) CACHE.announcements = cached.announcements;
            if (Array.isArray(cached.forumPosts)) CACHE.forumPosts = cached.forumPosts;
            if (Array.isArray(cached.ostracism)) CACHE.ostracism = cached.ostracism;
            if (Array.isArray(cached.users)) CACHE.users = cached.users;
            if (cached.userBanned) CACHE.userBanned = cached.userBanned;
            if (!CACHE.files && !CACHE.announcements && !CACHE.forumPosts) return false;
            CACHE.timestamp = Date.now(); // 当作刚取到，后续 30s 内直接复用
            console.log('⚡ 使用页面缓存（' + Math.round((Date.now() - cached.savedAt) / 1000) + ' 秒前）');
            return true;
        }

        function saveSidebarSnapshot() {
            try {
                const snap = { savedAt: Date.now(), items: {} };
                Object.keys(SIDEBAR_SNAPSHOT).forEach(id => {
                    const el = document.getElementById(id);
                    if (!el) return;
                    const kind = SIDEBAR_SNAPSHOT[id];
                    snap.items[id] = kind === 'html' ? el.innerHTML : kind === 'display' ? el.style.display :
                        el.textContent;
                });
                const dot = document.getElementById('msgUnreadDot');
                snap.dotShown = !!(dot && dot.classList.contains('show'));
                sessionStorage.setItem(PORTAL_UI_KEY, JSON.stringify(snap));
            } catch (e) { /* 忽略 */ }
        }

        function restoreSidebarSnapshot() {
            const snap = readPortalCache(PORTAL_UI_KEY);
            if (!snap || !snap.items) return false;
            Object.keys(snap.items).forEach(id => {
                const el = document.getElementById(id);
                if (!el) return;
                const kind = SIDEBAR_SNAPSHOT[id];
                if (kind === 'html') el.innerHTML = snap.items[id];
                else if (kind === 'display') el.style.display = snap.items[id];
                else el.textContent = snap.items[id];
            });
            const dot = document.getElementById('msgUnreadDot');
            if (dot) dot.classList.toggle('show', !!snap.dotShown);
            return true;
        }

        // ========================================================================
        //  工具函数
        // ========================================================================
        function escapeHtml(text) {
            if (!text) return '';
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }

        function formatTime(iso) {
            if (!iso) return '';
            const d = new Date(iso);
            return d.toLocaleString('zh-CN', { hour12: false });
        }

        function formatSize(bytes) {
            if (bytes === 0) return '0 B';
            const k = 1024;
            const sizes = ['B', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
        }

        function formatSizeSimple(bytes) {
            if (bytes === 0) return '0 MB';
            const mb = bytes / (1024 * 1024);
            return mb < 1 ? (bytes / 1024).toFixed(1) + ' KB' : mb.toFixed(1) + ' MB';
        }

        function getFileType(ext) {
            ext = ext.toLowerCase();
            if (['pdf'].includes(ext)) return 'pdf';
            if (['doc', 'docx', 'txt', 'md', 'rtf'].includes(ext)) return 'doc';
            if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'ico'].includes(ext)) return 'image';
            if (['mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm'].includes(ext)) return 'video';
            if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2'].includes(ext)) return 'zip';
            return 'other';
        }

        function getFileEmoji(ext) {
            const map = { pdf: '📄', doc: '📝', image: '🖼️', video: '🎬', zip: '📦', other: '📁' };
            return map[getFileType(ext)] || '📁';
        }

        function getFileColor(ext) {
            const map = { pdf: '#EF4444', doc: '#3B82F6', image: '#8B5CF6', video: '#EC4899', zip: '#F59E0B',
                other: '#6B7280' };
            return map[getFileType(ext)] || '#6B7280';
        }

        function getRoleColorClass(username) {
            if (!username) return 'role-user';
            if (isOwner(username)) return 'role-owner';
            if (isOfficial(username)) return 'role-official';
            if (isTeacher(username)) return 'role-teacher';
            if (isVip(username)) return 'role-vip';
            if (isAdmin(username)) return 'role-admin';
            if (currentUserBanned) return 'role-banned';
            return 'role-user';
        }

        function getRoleIcon(username) {
            if (!username) return '<i class="fas fa-user" style="font-size:11px;color:var(--text-light);"></i>';
            let icon = 'fa-user';
            let color = 'var(--text-light)';
            if (isOwner(username)) { icon = 'fa-crown';
                color = 'var(--owner-color)'; } else if (isOfficial(username)) { icon = 'fa-badge-check';
                color = 'var(--official-color)'; } else if (isTeacher(username)) { icon = 'fa-chalkboard-teacher';
                color = 'var(--teacher-color)'; } else if (isVip(username)) { icon = 'fa-star';
                color = 'var(--vip-color)'; } else if (isAdmin(username)) { icon = 'fa-user-shield';
                color = 'var(--admin-color)'; } else if (currentUserBanned) { icon = 'fa-ban';
                color = 'var(--banned-color)'; }
            return '<i class="fas ' + icon + '" style="font-size:11px;color:' + color + ';"></i>';
        }

        function getRoleTag(username) {
            if (!username) return '';
            if (isOwner(username)) return '<span class="tag owner-tag" style="font-size:9px;font-weight:700;padding:1px 8px;border-radius:10px;background:var(--owner-color);color:#fff;">站长</span>';
            if (isOfficial(username)) return '<span class="tag official-tag" style="font-size:9px;font-weight:700;padding:1px 8px;border-radius:10px;background:var(--official-color);color:#fff;">官方</span>';
            if (isTeacher(username)) return '<span class="tag teacher-tag" style="font-size:9px;font-weight:700;padding:1px 8px;border-radius:10px;background:var(--teacher-color);color:#fff;">老师</span>';
            if (isVip(username)) return '<span class="tag vip-tag" style="font-size:9px;font-weight:700;padding:1px 8px;border-radius:10px;background:var(--vip-color);color:#fff;">VIP用户</span>';
            if (isAdmin(username)) return '<span class="tag admin-tag" style="font-size:9px;font-weight:700;padding:1px 8px;border-radius:10px;background:var(--admin-color);color:#fff;">管理员</span>';
            if (currentUserBanned) return '<span class="tag banned-tag" style="font-size:9px;font-weight:700;padding:1px 8px;border-radius:10px;background:var(--banned-color);color:#fff;">封禁用户</span>';
            return '';
        }

        function showToast(message, type = 'info', duration = 3000) {
            const container = byId('toastContainer');
            const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
            const toast = document.createElement('div');
            toast.className = 'toast ' + type;
            toast.innerHTML = '<span class="toast-icon"><i class="fas ' + (icons[type] || icons.info) +
                '"></i></span><span>' + message + '</span>';
            container.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateX(30px)';
                setTimeout(() => toast.remove(), 300);
            }, duration);
        }

        // ========================================================================
        //  Markdown + LaTeX 渲染
        // ========================================================================
        const markedOptions = { breaks: true, gfm: true, headerIds: false, mangle: false };

        function renderMarkdown(text) {
            if (!text) return '';
            try { return marked.parse(text, markedOptions); } catch (e) {
                console.warn('Markdown 解析失败:', e);
                return escapeHtml(text);
            }
        }

function renderAndRenderLatex(element) {
    let text = element.dataset.raw;
    if (text) {
        try { text = decodeURIComponent(text); } catch(e) { text = element.textContent; }
    } else {
        text = element.textContent || element.innerText;
    }
    if (!text || !text.trim()) return;
    const placeholders = [];
    let processed = text.replace(/\$\$([\s\S]*?)\$\$/g, function(match, formula) {
        const id = '##LATEX_BLOCK_' + placeholders.length + '##';
        placeholders.push(formula.trim());
        return id;
    });
    let html = renderMarkdown(processed);
    placeholders.forEach(function(formula, index) {
        html = html.replace('##LATEX_BLOCK_' + index + '##', '$$' + formula + '$$');
    });
    element.innerHTML = html;
    if (typeof renderMathInElement === 'function') {
        try {
            renderMathInElement(element, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false },
                    { left: '\\(', right: '\\)', display: false },
                    { left: '\\[', right: '\\]', display: true }
                ],
                throwOnError: false,
                trust: true
            });
        } catch (e) { console.warn('LaTeX 渲染失败:', e); }
    }
}

function renderAllContent() {
    console.log('🔄 开始渲染 Markdown + LaTeX...');
    document.querySelectorAll('.announcement-content[data-render="true"]').forEach(el => renderAndRenderLatex(el));
    document.querySelectorAll('.forum-post-modern .post-content[data-render="true"]').forEach(el => renderAndRenderLatex(el));
    document.querySelectorAll('.reply-item .reply-content[data-render="true"]').forEach(el => renderAndRenderLatex(el));
    console.log('✅ 渲染完成');
}

        // ========================================================================
        //  Supabase 客户端
        // ========================================================================
        async function supabaseRequest(path, options = {}) {
            const cleanPath = path.startsWith('/') ? path : '/' + path;
            const url = SUPABASE_URL + '/rest/v1' + cleanPath;
            const headers = {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
                'Content-Type': 'application/json',
                ...options.headers
            };
            if (options.method === 'POST' || options.method === 'PATCH') headers['Prefer'] = 'return=representation';
            const fetchOptions = { method: options.method || 'GET', headers: headers };
            if (options.body) fetchOptions.body = options.body;
            try {
                const response = await fetch(url, fetchOptions);
                if (response.status === 204) return { success: true };
                const contentLength = response.headers.get('content-length');
                if (contentLength === '0') return { success: true };
                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error('请求失败 (' + response.status + '): ' + errorText);
                }
                const text = await response.text();
                if (!text || text.trim() === '') return { success: true };
                return JSON.parse(text);
            } catch (err) { console.error('Supabase 请求失败:', err); throw err; }
        }

        // ========================================================================
        //  密码工具
        // ========================================================================
        async function hashPassword(password) {
            const encoder = new TextEncoder();
            const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(password));
            return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
        }

        // ========================================================================
        //  用户管理
        // ========================================================================
        const SESSION_KEY = 'class_resource_session';

        function getSession() {
            try { const data = localStorage.getItem(SESSION_KEY); return data ? JSON.parse(data) : null; } catch { return null; }
        }

        function setSession(username, userId) {
            localStorage.setItem(SESSION_KEY, JSON.stringify({ username, userId, loginTime: Date.now() }));
        }

        function clearSession() { localStorage.removeItem(SESSION_KEY); }

        function isLoggedIn() { return !!getSession(); }

        function getCurrentUser() { const s = getSession(); return s ? s.username : null; }

        function getCurrentUserId() { const s = getSession(); return s ? s.userId : null; }

        // ========================================================================
        //  注册
        // ========================================================================
        async function register(username, password, passwordConfirm) {
            if (!username || username.length < 3 || username.length > 20) throw new Error('用户名必须是 3-20 个字符');
            if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]+$/.test(username)) throw new Error('用户名只能包含字母、数字、下划线和中文');
            if (!password || password.length < 6) throw new Error('密码至少 6 位');
            if (password !== passwordConfirm) throw new Error('两次输入的密码不一致');
            const passwordHash = await hashPassword(password);
            const existing = await supabaseRequest('/users?username=eq.' + encodeURIComponent(username));
            if (existing && existing.length > 0 && existing.success !== true) throw new Error('用户名已被占用');
            const result = await supabaseRequest('/users', { method: 'POST', body: JSON.stringify({ username,
                    password_hash: passwordHash }) });
            if (Array.isArray(result) && result.length > 0) return { success: true, user: result[0] };
            if (result && result.id) return { success: true, user: result };
            return { success: true };
        }

        // ========================================================================
        //  登录
        // ========================================================================
        async function login(username, password) {
            if (!username || !password) throw new Error('请输入用户名和密码');
            const passwordHash = await hashPassword(password);
            const users = await supabaseRequest('/users?username=eq.' + encodeURIComponent(username));
            if (!users || users.length === 0) throw new Error('用户名或密码错误');
            const user = users[0];
            if (user.password_hash !== passwordHash) throw new Error('用户名或密码错误');
            const bans = await supabaseRequest('/user_bans?user_id=eq.' + user.id);
            if (bans && bans.length > 0 && bans[0].is_banned === true) throw new Error('您已被封禁，无法登录');
            setSession(username, user.id);
            clearCache();
            return { success: true, username, userId: user.id };
        }

        // ========================================================================
        //  检查用户是否被封禁
        // ========================================================================
        async function isUserBanned(userId) {
            if (CACHE.userBanned && CACHE.userBanned.userId === userId && isCacheValid()) {
                return CACHE.userBanned.value === true;
            }
            try {
                const bans = await supabaseRequest('/user_bans?user_id=eq.' + userId);
                const banned = bans && bans.length > 0 && bans[0].is_banned === true;
                CACHE.userBanned = { userId: userId, value: banned };
                return banned;
            } catch { return false; }
        }

        async function isUsernameBanned(username) {
            try {
                const users = await supabaseRequest('/users?username=eq.' + encodeURIComponent(username) + '&select=id');
                if (!users || users.length === 0) return false;
                const bans = await supabaseRequest('/user_bans?user_id=eq.' + users[0].id + '&is_banned=eq.true');
                return bans && bans.length > 0;
            } catch { return false; }
        }

        // ========================================================================
        //  权限管理（陶片放逐系统）
        // ========================================================================
        const PERMISSION_TYPES = {
            chat: '私信',
            forum: '讨论区发帖/回复',
            upload: '上传文件',
            download: '下载文件',
            all: '全部权限'
        };

        // ========================================================================
        //  权限检查（基于最新记录）
        // ========================================================================
        async function checkUserHasPermission(targetUser, permissionType) {
            if (!targetUser) return true;
            if (isOwner(targetUser)) return true;

            const records = await fetchOstracismRecords();
            const userRecords = records.filter(r =>
                r.target_user === targetUser &&
                (r.permission_type === permissionType || r.permission_type === 'all')
            );

            if (userRecords.length === 0) return true;

            const sorted = userRecords.sort((a, b) =>
                new Date(b.created_at) - new Date(a.created_at)
            );
            const latest = sorted[0];

            return latest.action === 'grant';
        }

        async function setUserPermission(targetUser, adminUser, action, permissionType, reason = '') {
            if (!targetUser || !adminUser) throw new Error('请选择用户');
            if (!['grant', 'revoke'].includes(action)) throw new Error('无效的操作类型');
            if (!['chat', 'forum', 'upload', 'download', 'all'].includes(permissionType)) throw new Error('无效的权限类型');

            if (isAdmin(targetUser) && !isOwner(adminUser)) {
                throw new Error('只有站长可以管理管理员权限');
            }

            if (targetUser === adminUser) throw new Error('不能操作自己的权限');

            const permissionLabel = PERMISSION_TYPES[permissionType] || permissionType;

            await supabaseRequest('/ostracism_records', {
                method: 'POST',
                body: JSON.stringify({
                    target_user: targetUser,
                    admin_user: adminUser,
                    action: action,
                    permission_type: permissionType,
                    permission_label: permissionLabel,
                    reason: reason.trim() || '未说明',
                    created_at: new Date().toISOString()
                })
            });

            CACHE.ostracism = null;
            return { success: true };
        }

        async function fetchOstracismRecords() {
            if (CACHE.ostracism && isCacheValid()) {
                return CACHE.ostracism;
            }
            try {
                const result = await supabaseRequest('/ostracism_records?order=created_at.desc');
                const data = (result && result.success !== true) ? result : [];
                CACHE.ostracism = data;
                CACHE.timestamp = Date.now();
                return data;
            } catch (err) {
                console.warn('获取处罚记录失败（表可能不存在）:', err.message);
                return [];
            }
        }

        async function renderOstracism() {
            const container = byId('ostracismList');
            if (!container) return;

            container.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner fa-spin"></i>加载中...</div>';

            try {
                const records = await fetchOstracismRecords();
                const badge = byId('ostracismBadge');
                badge.textContent = records.length;

                if (records.length === 0) {
                    container.innerHTML =
                        '<div style="text-align:center;padding:60px 20px;color:var(--text-light);"><i class="fas fa-balance-scale" style="font-size:48px;display:block;margin-bottom:12px;opacity:0.3;"></i><p>暂无处罚记录</p><p style="font-size:13px;margin-top:4px;">管理员可以通过权限管理功能创建记录</p></div>';
                    return;
                }

                container.innerHTML = records.map(record => {
                    const actionClass = record.action === 'grant' ? 'grant' : 'revoke';
                    const actionLabel = record.action === 'grant' ? '✅ 授予' : '🚫 撤销';
                    const permissionLabel = record.permission_label || record.permission_type || '未知权限';

                    return '<div class="ostracism-item"><div class="ostracism-header"><span class="ostracism-user">👤 ' +
                        escapeHtml(record.target_user) + '</span><span class="ostracism-action ' + actionClass +
                        '">' + actionLabel + '</span></div>' +
                        '<div class="ostracism-permission">📋 权限: <strong>' + escapeHtml(permissionLabel) +
                        '</strong></div>' +
                        (record.reason ? '<div class="ostracism-reason">📝 原因: ' + escapeHtml(record.reason) +
                            '</div>' : '') +
                        '<div class="ostracism-time">🕐 ' + formatTime(record.created_at) + '</div>' +
                        '<div class="ostracism-admin">👮 执行者: ' + escapeHtml(record.admin_user) + '</div>' +
                        '</div>';
                }).join('');

            } catch (err) {
                container.innerHTML =
                    '<div style="text-align:center;padding:60px 20px;color:#EF4444;"><i class="fas fa-exclamation-triangle" style="font-size:48px;display:block;margin-bottom:12px;"></i><p>加载失败: ' +
                    err.message + '</p></div>';
            }
        }

        // ========================================================================
        //  私信功能
        // ========================================================================
        let messagesCache = null;
        let messagesCacheTime = 0;

        async function sendPrivateMessage(targetUser, sentBy, title, content) {
            if (!targetUser || !title || !content) throw new Error('请填写完整信息');
            if (targetUser === sentBy) throw new Error('不能给自己发私信');

            const hasChatBan = !(await checkUserHasPermission(targetUser, 'chat'));
            if (hasChatBan) throw new Error('该用户已被禁止使用私信');

            await supabaseRequest('/notifications', {
                method: 'POST',
                body: JSON.stringify({
                    target_user: targetUser,
                    sent_by: sentBy,
                    title: title.trim(),
                    content: content.trim(),
                    is_read: false
                })
            });
            messagesCache = null;
            return { success: true };
        }

        async function fetchUserMessages(username) {
            try {
                const result = await supabaseRequest('/notifications?target_user=eq.' + encodeURIComponent(username) +
                    '&order=created_at.desc');
                return (result && result.success !== true) ? result : [];
            } catch { return []; }
        }

        async function markMessageAsRead(messageId) {
            await supabaseRequest('/notifications?id=eq.' + messageId, {
                method: 'PATCH',
                body: JSON.stringify({ is_read: true })
            });
            messagesCache = null;
            return { success: true };
        }

        async function markAllMessagesAsRead(username) {
            const msgs = await fetchUserMessages(username);
            const unread = msgs.filter(m => !m.is_read);
            for (const m of unread) { await markMessageAsRead(m.id); }
            messagesCache = null;
            return { success: true };
        }

        async function deleteMessage(messageId, currentUser) {
            const msgs = await supabaseRequest('/notifications?id=eq.' + messageId);
            if (!msgs || msgs.length === 0) throw new Error('私信不存在');
            const msg = msgs[0];
            if (msg.target_user !== currentUser) throw new Error('没有权限删除');
            await supabaseRequest('/notifications?id=eq.' + messageId, { method: 'DELETE' });
            messagesCache = null;
            return { success: true };
        }

        function renderMessagesContent(container, msgs) {
            const currentUser = getCurrentUser();

            if (msgs.length === 0) {
                container.innerHTML =
                    '<div style="text-align:center;padding:60px 20px;color:var(--text-light);"><i class="fas fa-inbox" style="font-size:48px;display:block;margin-bottom:12px;opacity:0.3;"></i><p>收件箱空空如也</p><button class="btn btn-primary" id="emptyNewMsgBtn" style="margin-top:12px;"><i class="fas fa-plus"></i> 发送第一条私信</button></div>';
                byId('emptyNewMsgBtn')?.addEventListener('click', openChatModal);
                return;
            }

            const unread = msgs.filter(m => !m.is_read);
            const dot = byId('msgUnreadDot');
            const badge = byId('msgBadge');

            if (unread.length > 0) {
                dot.classList.add('show');
                dot.textContent = unread.length > 99 ? '99+' : unread.length;
                badge.style.display = 'inline';
                badge.textContent = unread.length > 99 ? '99+' : unread.length;
            } else {
                dot.classList.remove('show');
                badge.style.display = 'none';
            }

            container.innerHTML = msgs.map(msg => {
                const isRead = msg.is_read || false;
                const canDelete = msg.target_user === currentUser;
                return '<div class="message-item ' + (isRead ? 'read' : 'unread') +
                    '"><div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;"><div style="flex:1;min-width:150px;"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><span style="font-weight:600;font-size:15px;' +
                    (isRead ? '' : 'color:var(--primary);') + '">' + (isRead ? '📖' : '🔔') + ' ' + escapeHtml(
                    msg.title) +
                    '</span>' + (!isRead ?
                        '<span style="font-size:10px;font-weight:600;background:var(--primary);color:#fff;padding:1px 10px;border-radius:10px;">未读</span>' :
                        '') +
                    '</div><div style="font-size:14px;color:var(--text-secondary);margin-top:4px;line-height:1.5;">' +
                    escapeHtml(msg.content) +
                    '</div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:4px;font-size:12px;color:var(--text-light);"><span>📩 来自: <strong>' +
                    escapeHtml(msg.sent_by) +
                    '</strong></span><span>🕐 ' + formatTime(msg.created_at) +
                    '</span></div></div><div style="display:flex;gap:6px;flex-wrap:wrap;flex-shrink:0;">' +
                    (!isRead ?
                        '<button class="msg-read-btn" data-id="' + msg.id +
                        '" style="padding:4px 14px;border:none;border-radius:6px;font-size:12px;font-weight:500;cursor:pointer;background:rgba(91,106,240,0.08);color:var(--primary);font-family:var(--font);">标记已读</button>'
                        : '') +
                    (canDelete ?
                        '<button class="msg-delete-btn" data-id="' + msg.id +
                        '" style="padding:4px 14px;border:none;border-radius:6px;font-size:12px;font-weight:500;cursor:pointer;background:rgba(239,68,68,0.08);color:#EF4444;font-family:var(--font);">删除</button>'
                        : '') +
                    '</div></div></div>';
            }).join('');

            container.querySelectorAll('.msg-read-btn').forEach(btn => {
                btn.addEventListener('click', async function() {
                    const id = parseInt(this.dataset.id);
                    try {
                        await markMessageAsRead(id);
                        showToast('✅ 已标记为已读', 'success', 1500);
                        await renderMessages();
                    } catch (err) { showToast('❌ ' + err.message, 'error'); }
                });
            });

            container.querySelectorAll('.msg-delete-btn').forEach(btn => {
                btn.addEventListener('click', async function() {
                    const id = parseInt(this.dataset.id);
                    if (!confirm('确定要删除这条私信吗？')) return;
                    try {
                        await deleteMessage(id, getCurrentUser());
                        showToast('🗑️ 已删除', 'success', 1500);
                        await renderMessages();
                    } catch (err) { showToast('❌ ' + err.message, 'error'); }
                });
            });

            const headerActions = document.querySelector('#pageMessages .page-actions');
            const oldBtn = byId('markAllReadBtn');
            if (oldBtn) oldBtn.remove();
            if (unread.length > 0) {
                const allReadBtn = document.createElement('button');
                allReadBtn.className = 'btn btn-outline';
                allReadBtn.id = 'markAllReadBtn';
                allReadBtn.innerHTML = '<i class="fas fa-check-double"></i> 全部已读';
                allReadBtn.addEventListener('click', async function() {
                    try {
                        await markAllMessagesAsRead(getCurrentUser());
                        showToast('✅ 全部已标记为已读', 'success', 1500);
                        await renderMessages();
                    } catch (err) { showToast('❌ ' + err.message, 'error'); }
                });
                headerActions.appendChild(allReadBtn);
            }
        }

        async function renderMessages() {
            const container = byId('messageList');
            const currentUser = getCurrentUser();

            if (!currentUser) {
                container.innerHTML =
                    '<div style="text-align:center;padding:60px 20px;color:var(--text-light);"><i class="fas fa-lock" style="font-size:48px;display:block;margin-bottom:12px;opacity:0.3;"></i><p>请先登录查看私信</p></div>';
                return;
            }

            container.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner fa-spin"></i>加载中...</div>';

            try {
                const now = Date.now();
                if (messagesCache && (now - messagesCacheTime) < 30000) {
                    renderMessagesContent(container, messagesCache);
                    return;
                }

                const msgs = await fetchUserMessages(currentUser);
                messagesCache = msgs;
                messagesCacheTime = now;
                renderMessagesContent(container, msgs);

            } catch (err) {
                container.innerHTML =
                    '<div style="text-align:center;padding:60px 20px;color:#EF4444;"><i class="fas fa-exclamation-triangle" style="font-size:48px;display:block;margin-bottom:12px;"></i><p>加载失败: ' +
                    err.message + '</p></div>';
            }
        }

        async function getUserList() {
            if (CACHE.users && isCacheValid()) {
                return CACHE.users;
            }
            try {
                const r = await supabaseRequest('/users?select=id,username');
                const users = (r && r.success !== true) ? r : [];
                CACHE.users = users;
                CACHE.timestamp = Date.now();
                return users;
            } catch { return []; }
        }

        async function openChatModal() {
            const currentUser = getCurrentUser();
            if (!currentUser) { showToast('⚠️ 请先登录', 'error'); return; }

            const hasChatBan = !(await checkUserHasPermission(currentUser, 'chat'));
            if (hasChatBan) { showToast('⚠️ 您已被禁止使用私信功能', 'error'); return; }

            const users = await getUserList();
            const availableUsers = users.filter(u => u.username !== currentUser);
            if (availableUsers.length === 0) { showToast('没有其他用户可发送私信', 'info'); return; }
            const select = byId('chatTargetUser');
            select.innerHTML = '<option value="">请选择用户...</option>' +
                availableUsers.map(u => '<option value="' + u.username + '">' + u.username + '</option>').join('');
            byId('chatTitle').value = '';
            byId('chatContent').value = '';
            byId('chatModal').classList.add('active');
            document.body.style.overflow = 'hidden';
        }

        function closeChatModal() {
            byId('chatModal').classList.remove('active');
            document.body.style.overflow = '';
        }

        // ========================================================================
        //  公告管理
        // ========================================================================
        async function fetchAnnouncements() {
            if (CACHE.announcements && isCacheValid()) {
                return CACHE.announcements;
            }
            try {
                const r = await supabaseRequest('/announcements?order=is_pinned.desc,created_at.desc');
                const data = (r && r.success !== true) ? r : [];
                CACHE.announcements = data;
                CACHE.timestamp = Date.now();
                return data;
            } catch { return []; }
        }

        async function publishAnnouncement(title, content, author) {
            if (!title || !content) throw new Error('标题和内容不能为空');
            if (title.length > 100) throw new Error('标题不能超过100个字符');
            const role = getRole(author);
            const isAdminUser = role === 'admin' || role === 'owner' || role === 'official' || role === 'teacher';
            await supabaseRequest('/announcements', { method: 'POST', body: JSON.stringify({ title: title.trim(),
                    content: content.trim(), author: author, is_admin: isAdminUser, is_pinned: false }) });
            CACHE.announcements = null;
            return { success: true };
        }

        async function deleteAnnouncement(id, currentUser) {
            const announcements = await supabaseRequest('/announcements?id=eq.' + id);
            if (!announcements || announcements.length === 0) throw new Error('公告不存在');
            const announcement = announcements[0];
            const role = getRole(currentUser);
            if (role === 'owner') {} else if (role === 'admin' || role === 'official' || role === 'teacher') {
                if (announcement.author !== currentUser) throw new Error('你只能删除自己发布的公告');
            } else throw new Error('没有权限删除公告');
            await supabaseRequest('/announcements?id=eq.' + id, { method: 'DELETE' });
            CACHE.announcements = null;
            return { success: true };
        }

        async function toggleAnnouncementPin(id, currentUser) {
            if (!isOwner(currentUser)) throw new Error('只有站长可以置顶公告');
            const announcements = await supabaseRequest('/announcements?id=eq.' + id);
            if (!announcements || announcements.length === 0) throw new Error('公告不存在');
            const currentPin = announcements[0].is_pinned || false;
            await supabaseRequest('/announcements?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ is_pinned: !
                        currentPin }) });
            CACHE.announcements = null;
            return { success: true, is_pinned: !currentPin };
        }

        // ========================================================================
        //  文件管理
        // ========================================================================
        const STORAGE_BUCKET = 'class-files';

        async function initStorage() {
            // 本标签页里已经确认过 bucket 存在就不用再问一次
            try { if (sessionStorage.getItem('sxyz_bucket_ok') === '1') return; } catch (e) { }
            try {
                const url = SUPABASE_URL + '/storage/v1/bucket/' + STORAGE_BUCKET;
                const response = await fetch(url, { headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' +
                            SUPABASE_ANON_KEY } });
                if (response.status === 404) {
                    await fetch(SUPABASE_URL + '/storage/v1/bucket', { method: 'POST', headers: { 'apikey': SUPABASE_ANON_KEY,
                            'Authorization': 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: STORAGE_BUCKET, name: STORAGE_BUCKET, public: true }) });
                    console.log('✅ Storage bucket 已创建');
                }
                try { sessionStorage.setItem('sxyz_bucket_ok', '1'); } catch (e) { }
            } catch (err) { console.error('初始化 Storage 失败:', err); }
        }

        async function uploadFileToStorage(file, fileName) {
            const ext = fileName.split('.').pop() || '';
            const safeName = Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + ext;
            const filePath = 'uploads/' + safeName;
            const url = SUPABASE_URL + '/storage/v1/object/' + STORAGE_BUCKET + '/' + filePath;
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000);
            try {
                const response = await fetch(url, { method: 'POST', headers: { 'apikey': SUPABASE_ANON_KEY,
                        'Authorization': 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': file.type ||
                        'application/octet-stream' }, body: file, signal: controller.signal });
                clearTimeout(timeoutId);
                if (!response.ok) throw new Error('上传失败: ' + await response.text());
                return { filePath, publicUrl: SUPABASE_URL + '/storage/v1/object/public/' + STORAGE_BUCKET + '/' +
                        filePath, safeName };
            } catch (err) {
                clearTimeout(timeoutId);
                if (err.name === 'AbortError') throw new Error('上传超时，请重试');
                throw err;
            }
        }

        async function deleteFileFromStorage(filePath) {
            const url = SUPABASE_URL + '/storage/v1/object/' + STORAGE_BUCKET + '/' + filePath;
            await fetch(url, { method: 'DELETE', headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' +
                        SUPABASE_ANON_KEY } });
        }

        async function getStorageUsage() {
            try {
                const files = await fetchFiles();
                let totalSize = 0;
                if (Array.isArray(files)) { totalSize = files.reduce((sum, f) => sum + (f.file_size || 0), 0); }
                return { used: totalSize, total: 1024 * 1024 * 1024 };
            } catch (err) {
                console.warn('获取存储用量失败:', err);
                return { used: 0, total: 1024 * 1024 * 1024 };
            }
        }

        async function createFileRecord(fileData) {
            const result = await supabaseRequest('/files', { method: 'POST', body: JSON.stringify(fileData) });
            if (Array.isArray(result) && result.length > 0) return result[0];
            if (result && result.id) return result;
            return result;
        }

        async function fetchFiles(status = null) {
            if (CACHE.files && isCacheValid()) {
                return CACHE.files;
            }
            try {
                let url = '/files?order=created_at.desc';
                if (status) {
                    url += '&status=eq.' + encodeURIComponent(status);
                }
                const r = await supabaseRequest(url);
                const data = (r && r.success !== true) ? r : [];
                CACHE.files = data;
                CACHE.timestamp = Date.now();
                return data;
            } catch (err) {
                console.error('获取文件列表失败:', err);
                return [];
            }
        }

        async function updateFileStatus(fileId, status, reviewedBy, rejectReason = null) {
            const data = { status, reviewed_by: reviewedBy, reviewed_at: new Date().toISOString() };
            if (rejectReason) data.reject_reason = rejectReason;
            await supabaseRequest('/files?id=eq.' + fileId, { method: 'PATCH', body: JSON.stringify(data) });
            CACHE.files = null;
            return { success: true };
        }

        async function deleteFileRecord(fileId) {
            await supabaseRequest('/files?id=eq.' + fileId, { method: 'DELETE' });
            CACHE.files = null;
            return { success: true };
        }

        // ========================================================================
        //  举报审核
        // ========================================================================
        async function fetchReports(status = null) {
            try {
                let url = '/reports?order=created_at.desc';
                if (status) url += '&status=eq.' + status;
                const r = await supabaseRequest(url);
                return (r && r.success !== true) ? r : [];
            } catch { return []; }
        }

        async function updateReportStatus(reportId, status) {
            if (!['pending', 'resolved', 'dismissed'].includes(status)) {
                throw new Error('无效的状态值');
            }
            await supabaseRequest('/reports?id=eq.' + reportId, {
                method: 'PATCH',
                body: JSON.stringify({ status: status })
            });
            return { success: true };
        }

        async function openReportsReview() {
            const overlay = document.createElement('div');
            overlay.id = 'reportsReviewModal';
            overlay.style.cssText =
                'position: fixed; inset: 0; background: rgba(0,0,0,0.40); backdrop-filter: blur(8px); z-index: 99999; display: flex; align-items: center; justify-content: center; animation: fadeInOverlay 0.25s ease;';
            const modal = document.createElement('div');
            modal.style.cssText =
                'background: #fff; border-radius: 16px; padding: 28px 24px 24px; max-width: 750px; width: 92%; max-height: 85vh; box-shadow: 0 24px 64px rgba(0,0,0,0.20); display: flex; flex-direction: column; animation: scaleIn 0.3s ease; position: relative;';
            modal.innerHTML =
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;"><h3 style="font-size:20px;font-weight:700;"><i class="fas fa-flag" style="color:#EF4444;"></i> 举报审核中心<span id="reportsCount" style="font-size:14px;font-weight:400;color:var(--text-light);"></span></h3><button id="closeReportsBtn" style="background:none;border:none;font-size:24px;cursor:pointer;color:var(--text-light);">&times;</button></div><div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;"><button class="reports-filter-btn active" data-filter="all" style="padding:4px 14px;border:none;border-radius:8px;background:var(--primary);color:#fff;font-weight:500;cursor:pointer;font-family:var(--font);font-size:13px;">全部</button><button class="reports-filter-btn" data-filter="pending" style="padding:4px 14px;border:none;border-radius:8px;background:#f1f3f5;color:var(--text-secondary);font-weight:500;cursor:pointer;font-family:var(--font);font-size:13px;">待处理</button><button class="reports-filter-btn" data-filter="resolved" style="padding:4px 14px;border:none;border-radius:8px;background:#f1f3f5;color:var(--text-secondary);font-weight:500;cursor:pointer;font-family:var(--font);font-size:13px;">已处理</button><button class="reports-filter-btn" data-filter="dismissed" style="padding:4px 14px;border:none;border-radius:8px;background:#f1f3f5;color:var(--text-secondary);font-weight:500;cursor:pointer;font-family:var(--font);font-size:13px;">已驳回</button></div><div id="reportsList" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:12px;"><div style="text-align:center;padding:30px 0;color:var(--text-light);"><i class="fas fa-spinner fa-spin" style="font-size:24px;"></i> 加载中...</div></div>';
            overlay.appendChild(modal);
            document.body.appendChild(overlay);
            byId('closeReportsBtn').addEventListener('click', () => overlay.remove());
            overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
            document.querySelectorAll('.reports-filter-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.querySelectorAll('.reports-filter-btn').forEach(b => { b.classList.remove(
                            'active');
                        b.style.background = '#f1f3f5';
                        b.style.color = 'var(--text-secondary)'; });
                    btn.classList.add('active');
                    btn.style.background = 'var(--primary)';
                    btn.style.color = '#fff';
                    loadReports(btn.dataset.filter);
                });
            });
            await loadReports('all');
        }

        async function loadReports(filter) {
            const list = byId('reportsList');
            const countEl = byId('reportsCount');
            try {
                const reports = await fetchReports(filter === 'all' ? null : filter);
                countEl.textContent = '(' + reports.length + ' 条)';
                if (reports.length === 0) {
                    list.innerHTML =
                        '<div style="text-align:center;padding:30px 0;color:var(--text-light);"><i class="fas fa-check-circle" style="font-size:32px;color:#22C55E;display:block;margin-bottom:8px;"></i>暂无举报记录</div>';
                    return;
                }
                const currentUser = getCurrentUser();
                const isAdminUser = currentUser && isAdmin(currentUser);

                list.innerHTML = reports.map(report => {
                    const statusMap = {
                        pending: { label: '⏳ 待处理', color: '#D97706', bg: '#FEF3C7' },
                        resolved: { label: '✅ 已处理', color: '#059669', bg: '#D1FAE5' },
                        dismissed: { label: '❌ 已驳回', color: '#DC2626', bg: '#FEE2E2' }
                    };
                    const statusInfo = statusMap[report.status] || statusMap.pending;
                    const canAction = report.status === 'pending' && isAdminUser;

                    let typeLabel = '📌 未知';
                    if (report.target_type === 'file') typeLabel = '📄 文件';
                    else if (report.target_type === 'forum_post') typeLabel = '💬 帖子';
                    else if (report.target_type === 'forum_reply') typeLabel = '💬 回复';

                    return '<div style="background:#f8fafc;border-radius:10px;padding:12px 16px;border:1px solid #e2e8f0;margin-bottom:8px;">' +
                        '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;">' +
                        '<div style="flex:1;min-width:150px;">' +
                        '<div style="font-weight:600;font-size:14px;">' + typeLabel + ' (ID: ' + report.target_id + ')</div>' +
                        '<div style="font-size:13px;color:var(--text-secondary);">📝 ' + escapeHtml(report.reason || '未说明') + '</div>' +
                        '<div style="font-size:12px;color:var(--text-light);margin-top:4px;">🚨 举报人: <strong>' + escapeHtml(report.reported_by) + '</strong> · ' + formatTime(report.created_at) + '</div>' +
                        '</div>' +
                        '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">' +
                        '<span style="font-size:12px;font-weight:600;padding:2px 12px;border-radius:10px;background:' + statusInfo.bg + ';color:' + statusInfo.color + ';">' + statusInfo.label + '</span>' +
                        (canAction ?
                            '<div style="display:flex;gap:4px;margin-top:4px;">' +
                            '<button class="resolve-report-btn" data-id="' + report.id + '" style="padding:3px 12px;border:none;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;font-family:var(--font);background:#22C55E;color:#fff;">✅ 处理</button>' +
                            '<button class="dismiss-report-btn" data-id="' + report.id + '" style="padding:3px 12px;border:none;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;font-family:var(--font);background:#EF4444;color:#fff;">❌ 驳回</button>' +
                            '</div>' : '') +
                        '</div></div></div>';
                }).join('');

                list.querySelectorAll('.resolve-report-btn').forEach(btn => {
                    btn.addEventListener('click', async function() {
                        const id = parseInt(this.dataset.id);
                        if (!confirm('确定要将此举报标记为「已处理」吗？')) return;
                        try {
                            await updateReportStatus(id, 'resolved');
                            showToast('✅ 举报已标记为已处理', 'success', 1500);
                            await loadReports(filter);
                        } catch (err) {
                            showToast('❌ 操作失败: ' + err.message, 'error');
                        }
                    });
                });

                list.querySelectorAll('.dismiss-report-btn').forEach(btn => {
                    btn.addEventListener('click', async function() {
                        const id = parseInt(this.dataset.id);
                        if (!confirm('确定要驳回此举报吗？')) return;
                        try {
                            await updateReportStatus(id, 'dismissed');
                            showToast('❌ 举报已驳回', 'success', 1500);
                            await loadReports(filter);
                        } catch (err) {
                            showToast('❌ 操作失败: ' + err.message, 'error');
                        }
                    });
                });

            } catch (err) {
                list.innerHTML =
                    '<div style="text-align:center;padding:30px 0;color:#EF4444;"><i class="fas fa-exclamation-triangle" style="font-size:24px;display:block;margin-bottom:8px;"></i>加载失败: ' +
                    err.message + '</div>';
            }
        }

        // ========================================================================
        //  审核功能
        // ========================================================================
        async function openReviewPanel() {
            const container = byId('reviewPanelContainer');
            if (!container) return;

            container.innerHTML = '<div class="review-panel"><div class="review-empty"><i class="fas fa-spinner fa-spin" style="font-size:24px;"></i> 加载中...</div></div>';

            try {
                const allPendingFiles = await fetchFiles('pending');
                const pendingFiles = allPendingFiles.filter(f => f.status === 'pending');

                if (pendingFiles.length === 0) {
                    container.innerHTML =
                        '<div class="review-panel"><div class="review-empty"><i class="fas fa-check-circle" style="font-size:32px;color:#22C55E;display:block;margin-bottom:8px;"></i>🎉 暂无待审核文件</div></div>';
                    return;
                }

                let html = '<div class="review-panel"><h3 style="font-size:16px;font-weight:700;margin-bottom:12px;"><i class="fas fa-clock" style="color:#D97706;"></i> 待审核文件 (' +
                    pendingFiles.length + ')</h3>';

                pendingFiles.forEach(file => {
                    const category = file.category || '其他';
                    const ext = (file.file_name || '').split('.').pop().toLowerCase();
                    const url = SUPABASE_URL + '/storage/v1/object/public/' + STORAGE_BUCKET + '/' + file
                        .file_path;

                    html += '<div class="review-item" data-id="' + file.id +
                        '"><div class="review-header"><span class="review-file-name">' + file.file_name +
                        '</span><span class="review-meta">' + formatSize(file.file_size) + ' · 上传者: ' + file
                        .uploaded_by + ' · 📂 ' + category + '</span></div>' +
                        '<div style="font-size:12px;color:var(--text-light);margin-top:2px;">上传时间: ' +
                        formatTime(file.created_at) + '</div>' +
                        '<div class="review-actions">' +
                        '<button class="preview-btn" data-url="' + url + '" data-ext="' + ext +
                        '" data-name="' + file.file_name + '"><i class="fas fa-eye"></i> 预览</button>' +
                        '<button class="approve-btn" data-id="' + file.id +
                        '"><i class="fas fa-check"></i> 通过</button>' +
                        '<button class="reject-btn" data-id="' + file.id +
                        '"><i class="fas fa-times"></i> 拒绝</button>' +
                        '</div></div>';
                });

                html += '</div>';
                container.innerHTML = html;

                container.querySelectorAll('.preview-btn').forEach(btn => {
                    btn.addEventListener('click', function() {
                        const url = this.dataset.url;
                        const ext = this.dataset.ext;
                        const name = this.dataset.name;
                        if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext)) {
                            window.open(url, '_blank');
                            return;
                        }
                        if (ext === 'pdf') {
                            window.open(url, '_blank');
                            return;
                        }
                        if (['txt', 'md', 'json', 'xml', 'html', 'css', 'js', 'csv', 'log'].includes(ext)) {
                            fetch(url, { headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' +
                                        SUPABASE_ANON_KEY } })
                                .then(r => r.text())
                                .then(text => {
                                    const w = window.open('', '_blank');
                                    w.document.write(
                                        '<html><head><title>预览 ' + name +
                                        '</title><style>body{font-family:monospace;padding:20px;white-space:pre-wrap;word-break:break-word;background:#f8fafc;}</style></head><body>' +
                                        text + '</body></html>');
                                    w.document.close();
                                }).catch(() => showToast('❌ 预览失败', 'error'));
                            return;
                        }
                        showToast('📥 该类型不支持预览，请下载查看', 'info', 2000);
                        window.open(url, '_blank');
                    });
                });

                container.querySelectorAll('.approve-btn').forEach(btn => {
                    btn.addEventListener('click', async function() {
                        const id = parseInt(this.dataset.id);
                        if (confirm('确定要通过此文件吗？')) {
                            try {
                                await updateFileStatus(id, 'approved', getCurrentUser());
                                showToast('✅ 已通过审核', 'success');
                                await openReviewPanel();
                                clearCache();
                                await refreshAll();
                            } catch (err) { showToast('❌ ' + err.message, 'error'); }
                        }
                    });
                });

                container.querySelectorAll('.reject-btn').forEach(btn => {
                    btn.addEventListener('click', async function() {
                        const id = parseInt(this.dataset.id);
                        const reason = prompt('请输入拒绝原因（可选）：');
                        if (reason === null) return;
                        try {
                            const file = allFiles.find(f => f.id === id);
                            if (file && file.file_path) await deleteFileFromStorage(file.file_path);
                            await updateFileStatus(id, 'rejected', getCurrentUser(), reason ||
                                '未说明原因');
                            await deleteFileRecord(id);
                            showToast('❌ 已拒绝并删除文件', 'success');
                            await openReviewPanel();
                            clearCache();
                            await refreshAll();
                        } catch (err) { showToast('❌ ' + err.message, 'error'); }
                    });
                });

            } catch (err) {
                container.innerHTML =
                    '<div class="review-panel"><div class="review-empty" style="color:#EF4444;"><i class="fas fa-exclamation-triangle" style="font-size:32px;display:block;margin-bottom:8px;"></i>加载失败: ' +
                    err.message + '</div></div>';
            }
        }

        // ========================================================================
        //  权限管理模态框
        // ========================================================================
        async function openPermissionModal() {
            const currentUser = getCurrentUser();
            if (!currentUser) { showToast('⚠️ 请先登录', 'error'); return; }
            if (!isAdmin(currentUser)) { showToast('⚠️ 没有管理员权限', 'error'); return; }

            const users = await getUserList();
            const select = byId('permissionTargetUser');
            select.innerHTML = '<option value="">请选择用户...</option>' +
                users.filter(u => u.username !== currentUser)
                .map(u => '<option value="' + u.username + '">' + u.username + '</option>').join('');

            byId('permissionReason').value = '';
            byId('permissionModal').classList.add('active');
            document.body.style.overflow = 'hidden';
        }

        function closePermissionModal() {
            byId('permissionModal').classList.remove('active');
            document.body.style.overflow = '';
        }

        async function submitPermission() {
            const targetUser = byId('permissionTargetUser').value;
            const action = byId('permissionAction').value;
            const permissionType = byId('permissionType').value;
            const reason = byId('permissionReason').value.trim();
            const currentUser = getCurrentUser();

            if (!targetUser) { showToast('⚠️ 请选择目标用户', 'error'); return; }
            if (targetUser === currentUser) { showToast('⚠️ 不能操作自己的权限', 'error'); return; }

            const btn = byId('permissionModalSubmit');
            btn.disabled = true;
            btn.textContent = '处理中...';

            try {
                await setUserPermission(targetUser, currentUser, action, permissionType, reason);
                const actionLabel = action === 'grant' ? '授予' : '撤销';
                const permissionLabel = PERMISSION_TYPES[permissionType] || permissionType;
                showToast('✅ 已' + actionLabel + ' ' + targetUser + ' 的 ' + permissionLabel + ' 权限', 'success', 3000);
                closePermissionModal();
                await renderOstracism();
                const records = await fetchOstracismRecords();
                byId('ostracismBadge').textContent = records.length;
            } catch (err) {
                showToast('❌ ' + err.message, 'error');
            } finally {
                btn.disabled = false;
                btn.textContent = '确认';
            }
        }

        // ========================================================================
        //  渲染公告
        // ========================================================================
        let announcements = [];
        let announcementsExpanded = false;
        const MAX_VISIBLE_ANNOUNCEMENTS = 5;
        let announcementAuthorBanCache = {};

async function renderAnnouncements() {
    const container = byId('announcementList');
    const currentUser = getCurrentUser();
    if (!container) return;

    if (announcements.length === 0) {
        container.innerHTML =
            '<div style="text-align:center;padding:20px;color:var(--text-light);font-size:14px;"><i class="fas fa-inbox" style="font-size:24px;display:block;margin-bottom:8px;opacity:0.3;"></i>暂无公告</div>';
        return;
    }

    const uniqueAuthors = [...new Set(announcements.map(a => a.author))];
    for (const author of uniqueAuthors) {
        announcementAuthorBanCache[author] = await isUsernameBanned(author);
    }

    const sorted = [...announcements].sort((a, b) => {
        if (a.is_pinned && !b.is_pinned) return -1;
        if (!a.is_pinned && b.is_pinned) return 1;
        return 0;
    });
    const visibleCount = announcementsExpanded ? sorted.length : Math.min(sorted.length, MAX_VISIBLE_ANNOUNCEMENTS);
    let html = '';
    sorted.forEach((item, index) => {
        const isHidden = index >= visibleCount;
        const isPinned = item.is_pinned || false;
        const author = item.author;
        const canDelete = (currentUser && (isOwner(currentUser) || (isAdmin(currentUser) && author ===
            currentUser) || (isOfficial(currentUser) && author === currentUser) || (isTeacher(
            currentUser) && author === currentUser)));
        const canPin = currentUser && isOwner(currentUser);
        const authorColorClass = getRoleColorClass(author);
        const tagHtml = getRoleTag(author);
        let actionsHtml = '';
        if (canDelete) actionsHtml +=
            '<button class="delete-announce-btn" data-id="' + item.id +
            '" style="padding:4px 14px;border:none;border-radius:8px;font-size:12px;font-weight:500;cursor:pointer;transition:var(--transition);font-family:var(--font);background:rgba(239,68,68,0.08);color:#EF4444;"><i class="fas fa-trash"></i> 删除</button>';
        if (canPin) actionsHtml +=
            '<button class="pin-announce-btn ' + (isPinned ? 'pinned' : '') + '" data-id="' + item.id +
            '" data-pinned="' + isPinned +
            '" style="padding:4px 14px;border:none;border-radius:8px;font-size:12px;font-weight:500;cursor:pointer;transition:var(--transition);font-family:var(--font);background:rgba(245,158,11,0.08);color:#F59E0B;"><i class="fas fa-thumbtack"></i> ' +
            (isPinned ? '取消置顶' : '置顶') + '</button>';
        const rawContent = encodeURIComponent(item.content);
        html += '<div class="announcement-item-modern ' + (isPinned ? 'pinned' : '') + (isHidden ?
                ' announcement-hidden' : '') + '" data-id="' + item.id +
            '"><div class="announcement-header"><div class="announcement-title">' + (isPinned ?
                '<i class="fas fa-thumbtack pin-icon"></i>' : '') + escapeHtml(item.title) + (isPinned ?
                '<span style="font-size:10px;font-weight:700;padding:1px 8px;border-radius:10px;background:#F59E0B;color:#fff;">置顶</span>' :
                '') + '</div><div class="announcement-meta"><span><span class="author-name ' +
            authorColorClass + '" style="font-weight:600;">' + escapeHtml(author) + '</span>' + tagHtml +
            '</span><span>' + formatTime(item.created_at) +
            '</span></div></div><div class="announcement-content markdown-body" data-render="true" data-raw="' +
            rawContent + '"></div>' + (actionsHtml ? '<div class="announcement-actions">' +
                actionsHtml + '</div>' : '') + '</div>';
    });
    if (sorted.length > MAX_VISIBLE_ANNOUNCEMENTS) {
        const toggleText = announcementsExpanded ? '收起 ↑' : '展开查看更多 (' + (sorted.length -
            MAX_VISIBLE_ANNOUNCEMENTS) + ' 条) ↓';
        html += '<div style="text-align:center;margin-top:8px;"><button id="announcementToggleBtn" style="padding:6px 20px;border:none;border-radius:10px;background:rgba(91,106,240,0.08);color:var(--primary);font-size:13px;font-weight:500;cursor:pointer;transition:var(--transition);font-family:var(--font);">' +
            toggleText + '</button></div>';
    }
    container.innerHTML = html;

    container.querySelectorAll('.delete-announce-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.dataset.id);
            const item = announcements.find(a => a.id === id);
            if (item) showDeleteAnnouncementModal(id, item.title, item.author);
        });
    });
    container.querySelectorAll('.pin-announce-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            try {
                const result = await toggleAnnouncementPin(parseInt(btn.dataset.id), getCurrentUser());
                showToast(result.is_pinned ? '✅ 已置顶' : '✅ 已取消置顶', 'success');
                await loadAnnouncements();
            } catch (err) { showToast('❌ ' + err.message, 'error'); }
        });
    });
    const toggleBtn = byId('announcementToggleBtn');
    if (toggleBtn) toggleBtn.addEventListener('click', () => { announcementsExpanded = !announcementsExpanded;
        renderAnnouncements(); });

    byId('statAnnouncements').textContent = announcements.length;
    byId('homeBadge').textContent = announcements.length;
    setTimeout(renderAllContent, 100);
}

        async function loadAnnouncements() {
            try {
                announcements = await fetchAnnouncements();
                await renderAnnouncements();
            } catch (err) { console.error('加载公告失败:', err);
                showToast('加载公告失败', 'error'); }
        }

        // ========================================================================
        //  渲染文件列表
        // ========================================================================
        let allFiles = [];
        let currentCategory = 'all';
        let searchQuery = '';
        let fileUploaderBanCache = {};
        let lastRenderKey = '';

        async function renderFiles(fileList) {
            const grid = byId('fileGrid');
            if (!grid) return;

            const renderKey = fileList.length + '_' + currentCategory + '_' + searchQuery;
            if (renderKey === lastRenderKey && fileList.length > 0) {
                byId('statFiles').textContent = fileList.length;
                const filtered = fileList.filter(f => f.status === 'approved');
                byId('fileBadge').textContent = filtered.length;
                return;
            }
            lastRenderKey = renderKey;

            if (currentUserBanned) {
                grid.innerHTML =
                    '<div style="grid-column:1/-1;text-align:center;padding:40px 20px;color:var(--banned-color);"><i class="fas fa-ban" style="font-size:48px;display:block;margin-bottom:12px;opacity:0.5;"></i><h3>⚠️ 您已被封禁</h3><p>您无法查看和上传任何文件。</p></div>';
                return;
            }

            const currentUser = getCurrentUser();
            const hasDownloadBan = !(await checkUserHasPermission(currentUser, 'download'));

            let filtered = fileList.filter(f => f.status === 'approved');
            if (currentCategory !== 'all') filtered = filtered.filter(f => (f.category || '其他') === currentCategory);
            if (searchQuery.trim()) filtered = filtered.filter(f => f.file_name.toLowerCase().includes(searchQuery.trim()
                .toLowerCase()));

            byId('statFiles').textContent = fileList.length;
            byId('fileBadge').textContent = filtered.length;

            if (filtered.length === 0) {
                grid.innerHTML =
                    '<div style="grid-column:1/-1;text-align:center;padding:40px 20px;color:var(--text-light);"><i class="fas fa-inbox" style="font-size:40px;display:block;margin-bottom:8px;opacity:0.3;"></i><p>' +
                    (fileList.length === 0 ? '还没有任何资源' : '没有匹配的文件') + '</p></div>';
                return;
            }

            const uniqueUploaders = [...new Set(filtered.map(f => f.uploaded_by).filter(Boolean))];
            for (const uploader of uniqueUploaders) {
                fileUploaderBanCache[uploader] = await isUsernameBanned(uploader);
            }

            const loggedIn = isLoggedIn();

            grid.innerHTML = filtered.map(file => {
                const fileType = file.file_type || 'other';
                const color = getFileColor(fileType);
                const emoji = getFileEmoji(fileType);
                const typeLabel = getFileType(fileType).toUpperCase();
                const category = file.category || '其他';
                const catColor = 'cat-' + category;
                const uploaderName = file.uploaded_by || '未知用户';
                const uploaderColorClass = getRoleColorClass(uploaderName);
                const uploaderTag = getRoleTag(uploaderName);
                const uploaderIcon = getRoleIcon(uploaderName);
                let canDelete = false;
                if (loggedIn && currentUser) {
                    if (isOwner(currentUser)) canDelete = true;
                    else if (isAdmin(currentUser) && file.uploaded_by === currentUser) canDelete = true;
                    else if (isOfficial(currentUser) && file.uploaded_by === currentUser) canDelete = true;
                    else if (isTeacher(currentUser) && file.uploaded_by === currentUser) canDelete = true;
                    else if (file.uploaded_by === currentUser) canDelete = true;
                }
                const canDownload = loggedIn && !hasDownloadBan;
                return '<div class="file-card-modern"><span class="file-type-tag">' + typeLabel +
                    '</span><div class="file-icon">' + emoji +
                    '</div><div class="file-name text-ellipsis" title="' + file.file_name + '">' + file.file_name +
                    '</div><span class="file-category-tag ' + catColor + '">📂 ' + category +
                    '</span><div class="file-meta"><span>' + formatSize(file.file_size) + '</span><span>' +
                    formatTime(file.created_at) + '</span></div><div class="file-uploader">' + uploaderIcon +
                    ' <a class="uploader-name user-link ' + uploaderColorClass + '" href="user.html?u=' +
                    encodeURIComponent(uploaderName) + '" title="查看 ' + escapeHtml(uploaderName) + ' 的主页">' + escapeHtml(uploaderName) + '</a>' + uploaderTag +
                    '</div><div class="file-actions">' +
                    (canDownload ? '<button class="download-btn" data-id="' + file.id +
                        '"><i class="fas fa-download"></i> 下载</button>' : '<button disabled style="flex:1;padding:6px 0;border:none;border-radius:8px;font-size:12px;font-weight:500;cursor:not-allowed;font-family:var(--font);background:rgba(156,163,175,0.1);color:#9CA3AF;">⛔ 已禁用</button>'
                        ) +
                    (canDelete ? '<button class="delete-btn" data-id="' + file.id +
                        '"><i class="fas fa-trash"></i> 删除</button>' : '') +
                    (loggedIn ? '<button class="report-btn" data-id="' + file.id +
                        '" style="flex:1;padding:6px 0;border:none;border-radius:8px;font-size:12px;font-weight:500;cursor:pointer;transition:var(--transition);font-family:var(--font);background:rgba(239,68,68,0.04);color:#EF4444;"><i class="fas fa-flag"></i></button>' :
                        '') + '</div></div>';
            }).join('');

grid.querySelectorAll('.download-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const file = allFiles.find(f => f.id === parseInt(btn.dataset.id));
        if (file && file.file_path) {
            const downloadUrl = SUPABASE_URL + '/storage/v1/object/public/' + STORAGE_BUCKET + '/' + file.file_path
                + '?download=' + encodeURIComponent(file.file_name);
            window.open(downloadUrl, '_blank');
            showToast('📥 下载: ' + file.file_name, 'info', 1500);
        }
    });
});
            grid.querySelectorAll('.delete-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const file = allFiles.find(f => f.id === parseInt(btn.dataset.id));
                    if (file) showDeleteFileModal(file.id, file.file_name, file.uploaded_by);
                });
            });
            grid.querySelectorAll('.report-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    showReportContentModal('file', parseInt(btn.dataset.id));
                });
            });
        }

        // ========================================================================
        //  讨论区
        // ========================================================================
        let forumPosts = [];
        let forumExpanded = false;
        const MAX_VISIBLE_FORUM_POSTS = 5;

        async function fetchForumPosts() {
            if (CACHE.forumPosts && isCacheValid()) {
                return CACHE.forumPosts;
            }
            try {
                const r = await supabaseRequest('/forum_posts?order=created_at.desc');
                const data = (r && r.success !== true) ? r : [];
                CACHE.forumPosts = data;
                CACHE.timestamp = Date.now();
                return data;
            } catch { return []; }
        }

        async function publishForumPost(title, content, author) {
            if (!title || !content) throw new Error('标题和内容不能为空');
            if (title.length > 100) throw new Error('标题不能超过100个字符');

            const hasForumBan = !(await checkUserHasPermission(author, 'forum'));
            if (hasForumBan) throw new Error('您已被禁止在讨论区发言');

            const currentPosts = await fetchForumPosts();
            if (currentPosts.length >= 20) {
                const oldest = [...currentPosts].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))[0];
                await supabaseRequest('/forum_posts?id=eq.' + oldest.id, { method: 'DELETE' });
            }
            await supabaseRequest('/forum_posts', { method: 'POST', body: JSON.stringify({ title: title.trim(),
                    content: content.trim(), author: author, replies: [] }) });
            CACHE.forumPosts = null;
            return { success: true };
        }

        async function deleteForumPost(postId, currentUser) {
            const id = parseInt(postId);
            if (isNaN(id)) throw new Error('无效的帖子ID');
            const posts = await supabaseRequest('/forum_posts?id=eq.' + id);
            if (!posts || posts.length === 0) throw new Error('帖子不存在');
            const post = posts[0];
            const role = getRole(currentUser);
            if (role === 'owner') {} else if (role === 'admin' || role === 'official' || role === 'teacher') {
                if (post.author !== currentUser) throw new Error('你只能删除自己发布的帖子');
            } else {
                if (post.author !== currentUser) throw new Error('没有权限删除此帖子');
            }
            await supabaseRequest('/forum_posts?id=eq.' + id, { method: 'DELETE' });
            CACHE.forumPosts = null;
            return { success: true };
        }

        async function replyToPost(postId, content, author) {
            if (!content || content.trim().length < 1) throw new Error('回复内容不能为空');

            const hasForumBan = !(await checkUserHasPermission(author, 'forum'));
            if (hasForumBan) throw new Error('您已被禁止在讨论区发言');

            const id = parseInt(postId);
            if (isNaN(id)) throw new Error('无效的帖子ID');
            const posts = await supabaseRequest('/forum_posts?id=eq.' + id);
            if (!posts || posts.length === 0) throw new Error('帖子不存在');
            const post = posts[0];
            const replies = post.replies || [];
            replies.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), author: author,
                content: content.trim(), created_at: new Date().toISOString() });
            await supabaseRequest('/forum_posts?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ replies: replies }) });
            CACHE.forumPosts = null;
            return { success: true };
        }

        async function deleteReply(postId, replyId, currentUser) {
            const id = parseInt(postId);
            if (isNaN(id)) throw new Error('无效的帖子ID');
            const posts = await supabaseRequest('/forum_posts?id=eq.' + id);
            if (!posts || posts.length === 0) throw new Error('帖子不存在');
            const post = posts[0];
            const replies = post.replies || [];
            const replyIndex = replies.findIndex(r => r.id === replyId);
            if (replyIndex === -1) throw new Error('回复不存在');
            const reply = replies[replyIndex];
            const role = getRole(currentUser);
            if (role === 'owner') {} else if (role === 'admin' || role === 'official' || role === 'teacher') {
                if (reply.author !== currentUser && post.author !== currentUser) throw new Error('没有权限删除此回复');
            } else {
                if (reply.author !== currentUser && post.author !== currentUser) throw new Error('没有权限删除此回复');
            }
            replies.splice(replyIndex, 1);
            await supabaseRequest('/forum_posts?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ replies: replies }) });
            CACHE.forumPosts = null;
            return { success: true };
        }

async function renderForum() {
    const container = byId('forumPostList');
    const currentUser = getCurrentUser();
    try {
        const posts = [...forumPosts].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        byId('statPosts').textContent = posts.length;
        byId('forumBadge').textContent = posts.length;
        if (posts.length === 0) {
            container.innerHTML =
                '<div style="text-align:center;padding:40px 20px;color:var(--text-light);"><i class="fas fa-comment-slash" style="font-size:40px;display:block;margin-bottom:8px;opacity:0.3;"></i><p>暂无帖子，快来发布第一条吧！</p></div>';
            return;
        }
        const allAuthors = [...new Set(posts.flatMap(p => [p.author, ...(p.replies || []).map(r => r.author)]))];
        const banCache = {};
        for (const author of allAuthors) banCache[author] = await isUsernameBanned(author);
        const visibleCount = forumExpanded ? posts.length : Math.min(posts.length, MAX_VISIBLE_FORUM_POSTS);
        let html = '';
        posts.forEach((post, index) => {
            const isHidden = index >= visibleCount;
            const author = post.author;
            const authorColorClass = getRoleColorClass(author);
            const authorTag = getRoleTag(author);
            const canDeletePost = currentUser && (isOwner(currentUser) || post.author === currentUser || (
                isAdmin(currentUser) && post.author === currentUser) || (isOfficial(currentUser) &&
                post.author === currentUser) || (isTeacher(currentUser) && post.author === currentUser));
            const canReport = currentUser && !currentUserBanned;
            let repliesHtml = '';
            const replies = post.replies || [];
            if (replies.length > 0) {
                repliesHtml = '<div class="post-replies">';
                replies.forEach(reply => {
                    const replyAuthor = reply.author;
                    const replyColorClass = getRoleColorClass(replyAuthor);
                    const replyTag = getRoleTag(replyAuthor);
                    const canDeleteReply = currentUser && (isOwner(currentUser) || reply.author ===
                        currentUser || post.author === currentUser || (isAdmin(currentUser) &&
                        reply.author === currentUser) || (isOfficial(currentUser) && reply
                        .author === currentUser) || (isTeacher(currentUser) && reply.author ===
                        currentUser));
                    const canReportReply = currentUser && !currentUserBanned;
                    const rawReply = encodeURIComponent(reply.content);
                    repliesHtml += '<div class="reply-item"><div class="reply-author"><span class="' +
                        replyColorClass + '">' + escapeHtml(reply.author) + '</span> ' + replyTag +
                        '<span class="reply-time">' + formatTime(reply.created_at) +
                        '</span></div><div class="reply-content markdown-body" data-render="true" data-raw="' +
                        rawReply + '"></div><div class="reply-actions">' +
                        (canDeleteReply ?
                            '<button class="delete-reply-btn" data-post-id="' + post.id +
                            '" data-reply-id="' + reply.id + '">删除</button>' : '') +
                        (canReportReply ?
                            '<button class="report-reply-btn" data-post-id="' + post.id +
                            '" data-reply-id="' + reply.id +
                            '" style="background:rgba(239,68,68,0.06);color:#EF4444;"><i class="fas fa-flag"></i></button>'
                            : '') +
                        '</div></div>';
                });
                repliesHtml += '</div>';
            }
            const replyFormHtml = currentUser && !currentUserBanned ?
                '<div style="margin-top:8px;"><textarea placeholder="写回复... Shift+Enter 换行" class="reply-textarea" data-post-id="' +
                post.id +
                '" rows="2" style="width:100%;padding:8px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;font-family:var(--font);outline:none;background:#f8fafc;min-height:50px;resize:vertical;"></textarea><div style="display:flex;gap:6px;margin-top:6px;"><button class="submit-reply-btn" data-post-id="' +
                post.id +
                '" style="padding:4px 14px;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;transition:var(--transition);font-family:var(--font);background:var(--gradient);color:#fff;">回复</button></div></div>' :
                '';
            const rawContent = encodeURIComponent(post.content);
            html += '<div class="forum-post-modern ' + (isHidden ? 'forum-hidden' : '') + '" data-id="' +
                post.id + '"><div class="post-header"><div class="post-author"><a class="user-link ' +
                authorColorClass + '" href="user.html?u=' + encodeURIComponent(post.author) + '" title="查看 ' + escapeHtml(post.author) + ' 的主页">' + escapeHtml(post.author) + '</a> ' + authorTag +
                '</div><span class="post-time">' + formatTime(post.created_at) +
                '</span></div><div class="post-title">' + escapeHtml(post.title) +
                '</div><div class="post-content markdown-body" data-render="true" data-raw="' +
                rawContent + '"></div><div class="post-actions">' + (currentUser && !currentUserBanned ?
                    '<button class="reply-btn" data-post-id="' + post.id +
                    '"><i class="fas fa-reply"></i> 回复</button>' : '') + (canDeletePost ?
                    '<button class="delete-post-btn" data-id="' + post.id +
                    '" style="background:rgba(239,68,68,0.06);color:#EF4444;"><i class="fas fa-trash"></i> 删除</button>' :
                    '') + (canReport ? '<button class="report-post-btn" data-post-id="' + post.id +
                    '" style="background:rgba(239,68,68,0.06);color:#EF4444;"><i class="fas fa-flag"></i> 举报</button>' :
                    '') + '</div>' + repliesHtml + replyFormHtml + '</div>';
        });
        if (posts.length > MAX_VISIBLE_FORUM_POSTS) {
            const toggleText = forumExpanded ? '收起 ↑' : '展开查看更多 (' + (posts.length -
                MAX_VISIBLE_FORUM_POSTS) + ' 条) ↓';
            html += '<div style="text-align:center;margin-top:8px;"><button id="forumToggleBtn" style="padding:6px 20px;border:none;border-radius:10px;background:rgba(91,106,240,0.08);color:var(--primary);font-size:13px;font-weight:500;cursor:pointer;transition:var(--transition);font-family:var(--font);">' +
                toggleText + '</button></div>';
        }
        container.innerHTML = html;

        container.querySelectorAll('.delete-post-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = parseInt(btn.dataset.id);
                if (isNaN(id)) { showToast('❌ 无效的帖子ID', 'error'); return; }
                if (confirm('确定要删除此帖子吗？')) {
                    try {
                        await deleteForumPost(id, getCurrentUser());
                        showToast('🗑️ 帖子已删除', 'success');
                        await renderForum();
                    } catch (err) { showToast('❌ ' + err.message, 'error'); }
                }
            });
        });
        container.querySelectorAll('.reply-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const postId = parseInt(btn.dataset.postId);
                if (isNaN(postId)) { showToast('❌ 无效的帖子ID', 'error'); return; }
                const replyForm = btn.closest('.forum-post-modern').querySelector(
                    '.reply-textarea');
                if (replyForm) {
                    replyForm.style.display = replyForm.style.display === 'none' ? 'block' :
                        'none';
                    if (replyForm.style.display !== 'none') replyForm.focus();
                }
            });
        });
        container.querySelectorAll('.submit-reply-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const postId = parseInt(btn.dataset.postId);
                if (isNaN(postId)) { showToast('❌ 无效的帖子ID', 'error'); return; }
                const textarea = btn.closest('.forum-post-modern').querySelector(
                    '.reply-textarea');
                const content = textarea.value.trim();
                if (!content) { showToast('⚠️ 请输入回复内容', 'error'); return; }
                try {
                    await replyToPost(postId, content, getCurrentUser());
                    showToast('✅ 回复成功', 'success');
                    await renderForum();
                } catch (err) { showToast('❌ ' + err.message, 'error'); }
            });
        });
        container.querySelectorAll('.delete-reply-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const postId = parseInt(btn.dataset.postId);
                const replyId = btn.dataset.replyId;
                if (isNaN(postId)) { showToast('❌ 无效的帖子ID', 'error'); return; }
                if (confirm('确定要删除此回复吗？')) {
                    try {
                        await deleteReply(postId, replyId, getCurrentUser());
                        showToast('🗑️ 回复已删除', 'success');
                        await renderForum();
                    } catch (err) { showToast('❌ ' + err.message, 'error'); }
                }
            });
        });
        container.querySelectorAll('.report-post-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                showReportContentModal('forum_post', parseInt(btn.dataset.postId));
            });
        });
        container.querySelectorAll('.report-reply-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const postId = parseInt(btn.dataset.postId);
                const replyId = btn.dataset.replyId;
                showReportContentModal('forum_reply', replyId);
            });
        });
        container.querySelectorAll('.reply-textarea').forEach(textarea => {
            textarea.addEventListener('keydown', function(e) {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    const btn = this.closest('.forum-post-modern').querySelector(
                        '.submit-reply-btn');
                    if (btn) btn.click();
                }
            });
        });
        const toggleBtn = byId('forumToggleBtn');
        if (toggleBtn) toggleBtn.addEventListener('click', () => { forumExpanded = !forumExpanded;
            renderForum(); });
        setTimeout(renderAllContent, 100);
    } catch (err) {
        console.error('渲染讨论区失败:', err);
        container.innerHTML =
            '<div style="text-align:center;padding:40px 20px;color:#EF4444;"><i class="fas fa-exclamation-triangle" style="font-size:40px;display:block;margin-bottom:8px;"></i><p>加载失败: ' +
            err.message + '</p></div>';
    }
}

        // ========================================================================
        //  管理面板加载
        // ========================================================================
        async function loadAdminPanel() {
            const currentUser = getCurrentUser();
            if (!currentUser || !isAdmin(currentUser)) {
                byId('navAdmin').style.display = 'none';
                return;
            }
            byId('navAdmin').style.display = 'flex';
            await openReviewPanel();
        }

        // ========================================================================
        //  删除文件相关
        // ========================================================================
        let deleteFileTargetId = null;

        function showDeleteFileModal(id, name, uploader) {
            deleteFileTargetId = id;
            const currentUser = getCurrentUser();
            let msg = '确定要删除文件 "' + name + '" 吗？';
            if (isOwner(currentUser) && uploader !== currentUser) msg = '👑 站长权限：确定要删除 "' + uploader + '" 上传的文件 "' +
                name + '" 吗？';
            else if (isAdmin(currentUser) && uploader !== currentUser && !isOwner(uploader)) msg = '🔑 管理员权限：确定要删除 "' +
                uploader + '" 上传的文件 "' + name + '" 吗？';
            byId('deleteModalMsg').textContent = msg;
            byId('deleteModal').classList.add('active');
        }

        function hideDeleteFileModal() {
            byId('deleteModal').classList.remove('active');
            deleteFileTargetId = null;
        }

        async function confirmDeleteFile() {
            if (deleteFileTargetId === null) return;
            try {
                const file = allFiles.find(f => f.id === deleteFileTargetId);
                if (file && file.file_path) await deleteFileFromStorage(file.file_path);
                await deleteFileRecord(deleteFileTargetId);
                showToast('🗑️ 文件已删除', 'success', 1500);
                clearCache();
                await refreshAll();
            } catch (err) { showToast('删除失败', 'error'); }
            hideDeleteFileModal();
        }

        // ========================================================================
        //  删除公告相关
        // ========================================================================
        let deleteAnnouncementTargetId = null;

        function showDeleteAnnouncementModal(id, title, author) {
            deleteAnnouncementTargetId = id;
            byId('deleteAnnouncementMsg').textContent = '确定要删除公告 "' + title + '" 吗？' + (isOwner(
                getCurrentUser()) && author !== getCurrentUser() ? '\n👑 站长权限：此公告由 "' + author + '" 发布' : '');
            byId('deleteAnnouncementModal').classList.add('active');
        }

        function hideDeleteAnnouncementModal() {
            byId('deleteAnnouncementModal').classList.remove('active');
            deleteAnnouncementTargetId = null;
        }

        async function confirmDeleteAnnouncement() {
            if (deleteAnnouncementTargetId === null) return;
            try {
                await deleteAnnouncement(deleteAnnouncementTargetId, getCurrentUser());
                showToast('🗑️ 公告已删除', 'success', 1500);
                clearCache();
                await loadAnnouncements();
            } catch (err) { showToast('❌ ' + err.message, 'error'); }
            hideDeleteAnnouncementModal();
        }

        // ========================================================================
        //  封禁用户
        // ========================================================================
        let banUserTarget = null;

        function showBanUserModal(username, userId) {
            banUserTarget = { username, userId };
            const reason = prompt('请输入封禁 "' + username + '" 的原因：');
            if (reason === null) return;
            if (!reason.trim()) { showToast('⚠️ 请填写封禁原因', 'error'); return; }
            confirmBanUser(reason);
        }

        async function confirmBanUser(reason) {
            const currentUser = getCurrentUser();
            if (!currentUser) { showToast('⚠️ 请先登录', 'error'); return; }
            try {
                await banUserById(banUserTarget.userId, currentUser);
                await addBanRecord(banUserTarget.username, currentUser, reason);
                await setUserPermission(banUserTarget.username, currentUser, 'revoke', 'all', reason);
                showToast('✅ 已封禁用户 ' + banUserTarget.username, 'success', 3000);
                fileUploaderBanCache = {};
                announcementAuthorBanCache = {};
                clearCache();
                await refreshAll();
                await renderOstracism();
            } catch (err) { showToast('❌ ' + err.message, 'error'); }
        }

        async function showBanUserSelector() {
            try {
                const users = await getUserList();
                const currentUser = getCurrentUser();
                const bannedUsers = await supabaseRequest('/user_bans?is_banned=eq.true');
                const bannedIds = new Set();
                if (bannedUsers && bannedUsers.length > 0) bannedUsers.forEach(b => bannedIds.add(b.user_id));
                const availableUsers = users.filter(u => u.username !== currentUser && !isAdmin(u.username) && !bannedIds
                    .has(u.id));
                if (availableUsers.length === 0) { showToast('暂无普通用户可封禁', 'info'); return; }
                const userOptions = availableUsers.map(u => '<option value="' + u.id + '|' + u.username + '">' + u
                    .username + '</option>').join('');
                const overlay = document.createElement('div');
                overlay.style.cssText =
                    'position: fixed; inset: 0; background: rgba(0,0,0,0.40); backdrop-filter: blur(8px); z-index: 99999; display: flex; align-items: center; justify-content: center; animation: fadeInOverlay 0.25s ease;';
                const modal = document.createElement('div');
                modal.style.cssText =
                    'background: #fff; border-radius: 16px; padding: 28px 24px 24px; max-width: 400px; width: 92%; box-shadow: 0 24px 64px rgba(0,0,0,0.20); animation: scaleIn 0.3s ease;';
                modal.innerHTML =
                    '<h3 style="font-size:18px;font-weight:700;margin-bottom:12px;"><i class="fas fa-user-slash" style="color:#EF4444;"></i> 选择要封禁的用户</h3><select id="banUserSelect" style="width:100%;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;font-size:14px;font-family:var(--font);outline:none;background:#f8fafc;margin-bottom:12px;">' +
                    userOptions +
                    '</select><div style="display:flex;gap:10px;justify-content:flex-end;"><button id="banUserCancelBtn" style="padding:8px 24px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;font-family:var(--font);background:#F1F3F5;color:var(--text-secondary);">取消</button><button id="banUserConfirmBtn" style="padding:8px 24px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;font-family:var(--font);background:#EF4444;color:#fff;">封禁</button></div>';
                overlay.appendChild(modal);
                document.body.appendChild(overlay);
                byId('banUserCancelBtn').addEventListener('click', () => overlay.remove());
                overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
                byId('banUserConfirmBtn').addEventListener('click', () => {
                    const val = byId('banUserSelect').value;
                    const parts = val.split('|');
                    const userId = parseInt(parts[0]);
                    const username = parts[1];
                    overlay.remove();
                    showBanUserModal(username, userId);
                });
            } catch (err) { showToast('❌ ' + err.message, 'error'); }
        }

        // ========================================================================
        //  举报功能
        // ========================================================================
        async function reportContent(targetType, targetId, reportedBy, reason) {
            if (!reason || reason.trim().length < 5) throw new Error('请详细描述举报原因（至少5个字）');
            await supabaseRequest('/reports', { method: 'POST', body: JSON.stringify({ target_type: targetType,
                    target_id: String(targetId), reported_by: reportedBy, reason: reason.trim(), status: 'pending' }) });
            return { success: true };
        }

        function showReportContentModal(targetType, targetId) {
            const reason = prompt('请输入举报原因（至少5个字）：');
            if (reason === null) return;
            if (reason.trim().length < 5) { showToast('❌ 举报原因至少5个字', 'error'); return; }
            const currentUser = getCurrentUser();
            if (!currentUser) { showToast('⚠️ 请先登录', 'error'); return; }
            reportContent(targetType, targetId, currentUser, reason.trim()).then(() => showToast('✅ 举报已提交，管理员将尽快处理',
                'success', 3000)).catch(err => showToast('❌ 举报失败: ' + err.message, 'error'));
        }

        // ========================================================================
        //  封禁记录
        // ========================================================================
        async function fetchBanRecords() {
            try { const r = await supabaseRequest('/ban_records?order=banned_at.desc'); return (r && r.success !== true) ? r :
                    []; } catch { return []; }
        }

        async function fetchUnbanRecords() {
            try { const r = await supabaseRequest('/unban_records?order=unbanned_at.desc'); return (r && r.success !== true) ? r :
                    []; } catch { return []; }
        }

        async function addBanRecord(bannedUser, bannedBy, reason) {
            await supabaseRequest('/ban_records', { method: 'POST', body: JSON.stringify({ banned_user: bannedUser,
                    banned_by: bannedBy, reason: reason }) });
        }

        async function banUserById(userId, bannedBy) {
            const existing = await supabaseRequest('/user_bans?user_id=eq.' + userId);
            if (existing && existing.length > 0) {
                if (existing[0].is_banned === true) throw new Error('该用户已被封禁');
                await supabaseRequest('/user_bans?id=eq.' + existing[0].id, { method: 'PATCH', body: JSON.stringify({ is_banned: true }) });
                return { success: true };
            }
            await supabaseRequest('/user_bans', { method: 'POST', body: JSON.stringify({ user_id: userId, is_banned: true }) });
            return { success: true };
        }

        // ========================================================================
        //  🔥 核心：并行刷新所有数据
        // ========================================================================
        // ========================================================================
        //  用户详情页（user.html?u=<用户名> 或 /user/<用户名>）
        //  数据全部来自已有的 users / files / forum_posts / user_bans 表，
        //  不新增任何接口，也不改动其他页面的行为。
        // ========================================================================

        // 从三种形式里取用户名：/user/<name>、user.html?u=<name>、?user=<name>
        function getTargetUsernameFromUrl() {
            const search = new URLSearchParams(window.location.search);
            const q = search.get('u') || search.get('user') || search.get('username');
            if (q) return q.trim();

            const path = window.location.pathname;
            const m = path.match(/\/user\/([^\/]+)\/?$/);
            if (m) {
                try { return decodeURIComponent(m[1]).trim(); } catch (e) { return m[1].trim(); }
            }
            return '';
        }

        // 相对时间：刚刚 / N 分钟前 / N 小时前 / N 天前 / 具体日期
        function relativeTime(iso) {
            if (!iso) return '—';
            const then = new Date(iso).getTime();
            if (isNaN(then)) return '—';
            const diff = Date.now() - then;
            if (diff < 0) return formatTime(iso);
            const min = Math.floor(diff / 60000);
            if (min < 1) return '刚刚';
            if (min < 60) return min + ' 分钟前';
            const hour = Math.floor(min / 60);
            if (hour < 24) return hour + ' 小时前';
            const day = Math.floor(hour / 24);
            if (day < 30) return day + ' 天前';
            return formatTime(iso);
        }

        const ROLE_META = {
            owner:    { label: '站长',   icon: 'fa-crown',        cls: 'role-owner' },
            official: { label: '官方',   icon: 'fa-certificate',  cls: 'role-official' },
            teacher:  { label: '教师',   icon: 'fa-chalkboard-teacher', cls: 'role-teacher' },
            vip:      { label: 'VIP',    icon: 'fa-star',         cls: 'role-vip' },
            admin:    { label: '管理员', icon: 'fa-shield-alt',   cls: 'role-admin' },
            user:     { label: '普通用户', icon: 'fa-user',       cls: 'role-user' }
        };

        function roleBadgeHtml(role) {
            const meta = ROLE_META[role] || ROLE_META.user;
            return '<span class="user-role-badge ' + meta.cls + '"><i class="fas ' + meta.icon + '"></i> ' +
                meta.label + '</span>';
        }

        // 结算某用户在所有帖子里被回复的次数（replies 是 JSON 数组）
        function countRepliesBy(forumPosts, username) {
            let n = 0;
            (forumPosts || []).forEach(function (post) {
                let replies = post.replies;
                if (typeof replies === 'string') {
                    try { replies = JSON.parse(replies); } catch (e) { replies = []; }
                }
                if (!Array.isArray(replies)) return;
                replies.forEach(function (r) {
                    const author = r && (r.author || r.username || r.user);
                    if (author && author === username) n++;
                });
            });
            return n;
        }

        function sortByCreatedDesc(list) {
            return (list || []).slice().sort(function (a, b) {
                const ta = new Date(a && a.created_at || 0).getTime() || 0;
                const tb = new Date(b && b.created_at || 0).getTime() || 0;
                return tb - ta;
            });
        }

        async function renderUserDetail() {
            const loadingEl = byId('userLoading');
            const errorEl = byId('userError');
            const contentEl = byId('userContent');

            const username = getTargetUsernameFromUrl();
            if (!username) {
                loadingEl.style.display = 'none';
                errorEl.style.display = '';
                byId('userErrorTitle').textContent = '缺少用户名';
                byId('userErrorMessage').textContent = '链接里没有指定用户，请从讨论区或文件列表点击用户名进入。';
                return;
            }

            byId('userPageSubtitle').textContent = username;
            document.title = username + ' · 用户详情 · 单县一中资源站';

            try {
                // 1) 查用户（只取公开字段，绝不请求 password_hash）
                const users = await supabaseRequest('/users?username=eq.' +
                    encodeURIComponent(username) + '&select=id,username');
                const user = (Array.isArray(users) && users.length > 0) ? users[0] : null;

                if (!user) {
                    loadingEl.style.display = 'none';
                    errorEl.style.display = '';
                    byId('userErrorTitle').textContent = '找不到用户「' + username + '」';
                    byId('userErrorMessage').textContent = '该账号可能不存在或已被删除。';
                    return;
                }

                // 2) 并发拉取关联数据
                const [filesRes, postsRes, bansRes] = await Promise.all([
                    supabaseRequest('/files?order=created_at.desc').catch(function () { return []; }),
                    supabaseRequest('/forum_posts?order=created_at.desc').catch(function () { return []; }),
                    supabaseRequest('/user_bans?user_id=eq.' + user.id).catch(function () { return []; })
                ]);

                const allFiles = Array.isArray(filesRes) ? filesRes : [];
                const allPosts = Array.isArray(postsRes) ? postsRes : [];
                const bans = Array.isArray(bansRes) ? bansRes : [];

                const myFiles = sortByCreatedDesc(allFiles.filter(function (f) {
                    return f && f.uploaded_by === username;
                }));
                const myPosts = sortByCreatedDesc(allPosts.filter(function (p) {
                    return p && p.author === username;
                }));

                const role = getRole(username);
                const banned = bans.length > 0 && bans[0].is_banned === true;

                // 3) 资料卡
                byId('userProfileName').textContent = user.username;
                byId('userProfileAvatar').textContent = user.username.charAt(0).toUpperCase();

                let badges = roleBadgeHtml(role);
                if (banned) badges += '<span class="user-role-badge role-banned"><i class="fas fa-ban"></i> 已封禁</span>';
                if (username === getCurrentUser()) badges += '<span class="user-role-badge role-self"><i class="fas fa-user-check"></i> 这是你</span>';
                byId('userProfileBadges').innerHTML = badges;

                byId('userProfileMeta').innerHTML =
                    '<span><i class="fas fa-hashtag"></i> ID ' + escapeHtml(String(user.id)) + '</span>';

                // 4) 统计
                byId('statFiles').textContent = myFiles.length;
                byId('statPosts').textContent = myPosts.length;
                byId('statReplies').textContent = countRepliesBy(allPosts, username);
                byId('statBans').textContent = bans.length;

                // 5) 账户信息表
                const lastActive = myFiles.length || myPosts.length
                    ? [myFiles[0] && myFiles[0].created_at, myPosts[0] && myPosts[0].created_at]
                        .filter(Boolean).sort().pop()
                    : null;

                const rows = [
                    ['用户名', escapeHtml(user.username)],
                    ['用户 ID', escapeHtml(String(user.id))],
                    ['身份', roleBadgeHtml(role)],
                    ['账号状态', banned
                        ? '<span style="color:#dc2626;font-weight:600;">已封禁</span>'
                        : '<span style="color:#059669;font-weight:600;">正常</span>'],
                    ['上传文件', myFiles.length + ' 个'],
                    ['发帖数', myPosts.length + ' 篇'],
                    ['最近活跃', lastActive ? relativeTime(lastActive) + '（' + formatTime(lastActive) + '）' : '暂无记录']
                ];
                byId('userDetailRows').innerHTML = rows.map(function (r) {
                    return '<div class="user-detail-row"><span class="user-detail-key">' + r[0] +
                        '</span><span class="user-detail-value">' + r[1] + '</span></div>';
                }).join('');

                // 6) 最近上传（最多 10 个）
                const fileListEl = byId('userFileList');
                byId('userFilesCount').textContent = myFiles.length ? '共 ' + myFiles.length + ' 个' : '';
                if (myFiles.length === 0) {
                    fileListEl.innerHTML = '<div class="user-empty"><i class="fas fa-folder-open"></i><p>还没有上传过文件</p></div>';
                } else {
                    fileListEl.innerHTML = myFiles.slice(0, 10).map(function (f) {
                        const name = f.file_name || f.name || '未命名文件';
                        const size = typeof f.file_size === 'number' ? formatSize(f.file_size) : (f.file_size || '');
                        return '<div class="user-file-item">' +
                            '<i class="fas fa-file"></i>' +
                            '<span class="user-file-name" title="' + escapeHtml(name) + '">' + escapeHtml(name) + '</span>' +
                            '<span class="user-file-cat">' + escapeHtml(f.category || '未分类') + '</span>' +
                            '<span class="user-file-size">' + escapeHtml(String(size)) + '</span>' +
                            '<span class="user-file-time">' + escapeHtml(relativeTime(f.created_at)) + '</span>' +
                            '</div>';
                    }).join('');
                }

                // 7) 讨论区帖子（最多 10 篇）
                const postListEl = byId('userPostList');
                byId('userPostsCount').textContent = myPosts.length ? '共 ' + myPosts.length + ' 篇' : '';
                if (myPosts.length === 0) {
                    postListEl.innerHTML = '<div class="user-empty"><i class="fas fa-comments"></i><p>还没有在讨论区发过帖</p></div>';
                } else {
                    postListEl.innerHTML = myPosts.slice(0, 10).map(function (p) {
                        const title = p.title || '（无标题）';
                        let replies = p.replies;
                        if (typeof replies === 'string') { try { replies = JSON.parse(replies); } catch (e) { replies = []; } }
                        const replyCount = Array.isArray(replies) ? replies.length : 0;
                        return '<a class="user-post-item" href="forum.html#post-' + encodeURIComponent(p.id) + '">' +
                            '<span class="user-post-title">' + escapeHtml(title) + '</span>' +
                            '<span class="user-post-replies"><i class="fas fa-comment"></i> ' + replyCount + '</span>' +
                            '<span class="user-post-time">' + escapeHtml(relativeTime(p.created_at)) + '</span>' +
                            '</a>';
                    }).join('');
                }

                loadingEl.style.display = 'none';
                contentEl.style.display = '';
            } catch (err) {
                console.error('用户详情加载失败:', err);
                loadingEl.style.display = 'none';
                errorEl.style.display = '';
                byId('userErrorTitle').textContent = '加载失败';
                byId('userErrorMessage').textContent = err.message || '请稍后重试。';
            }
        }

        async function refreshAll() {
            try {
                const startTime = performance.now();
                console.log('🔄 开始加载数据...');

                const currentUser = getCurrentUser();
                const userId = getCurrentUserId();

                if (userId) currentUserBanned = await isUserBanned(userId);
                else currentUserBanned = false;

                const [files, announcementsData, forumData] = await Promise.all([
                    fetchFiles(),
                    fetchAnnouncements(),
                    fetchForumPosts()
                ]);

                allFiles = Array.isArray(files) ? files : [];
                announcements = Array.isArray(announcementsData) ? announcementsData : [];
                forumPosts = Array.isArray(forumData) ? forumData : [];

                fetchOstracismRecords().then(records => {
                    byId('ostracismBadge').textContent = records.length;
                }).catch(() => {});

                console.log(`✅ 数据加载完成 (${(performance.now() - startTime).toFixed(0)}ms)`);

                await Promise.all([
                    renderFiles(allFiles),
                    renderAnnouncements(),
                    renderForum()
                ]);

                const usage = await getStorageUsage();
                byId('statStorage').textContent = formatSizeSimple(usage.used);

                if (currentUser) {
                    try {
                        let msgs;
                        if (messagesCache && (Date.now() - messagesCacheTime) < 30000) {
                            msgs = messagesCache;
                        } else {
                            msgs = await fetchUserMessages(currentUser);
                            messagesCache = msgs;
                            messagesCacheTime = Date.now();
                        }
                        const unread = msgs.filter(m => !m.is_read);
                        const dot = byId('msgUnreadDot');
                        const badge = byId('msgBadge');
                        if (unread.length > 0) {
                            dot.classList.add('show');
                            dot.textContent = unread.length > 99 ? '99+' : unread.length;
                            badge.style.display = 'inline';
                            badge.textContent = unread.length > 99 ? '99+' : unread.length;
                        } else {
                            dot.classList.remove('show');
                            badge.style.display = 'none';
                        }
                    } catch (e) { /* 静默失败 */ }
                }

                updateUI();

                if (currentUser && isAdmin(currentUser)) {
                    await loadAdminPanel();
                } else {
                    byId('navAdmin').style.display = 'none';
                }

                setTimeout(() => {
                    renderAllContent();
                }, 200);

                // 把这轮数据与侧边栏状态存起来，下次切页面直接复用
                saveSidebarSnapshot();
                savePortalData();
                setTimeout(() => {
                    saveSidebarSnapshot(); // 陶片角标是异步来的，稍后再存一次
                    savePortalData();
                }, 1200);

                console.log(`✅ 全部加载完成 (${(performance.now() - startTime).toFixed(0)}ms)`);

            } catch (err) {
                console.error('刷新数据失败:', err);
                showToast('刷新数据失败: ' + err.message, 'error');
            }
        }

        // ========================================================================
        //  封禁记录显示
        // ========================================================================
        async function showBanRecords() {
            const modal = byId('banRecordsModal');
            const list = byId('banRecordsList');
            const count = byId('banRecordsCount');

            if (!modal || !list) return;

            modal.classList.add('active');
            document.body.style.overflow = 'hidden';

            list.innerHTML = '<div style="text-align:center;padding:30px 0;color:var(--text-light);"><i class="fas fa-spinner fa-spin" style="font-size:24px;"></i> 加载中...</div>';

            try {
                const [banRecords, unbanRecords] = await Promise.all([
                    fetchBanRecords(),
                    fetchUnbanRecords()
                ]);

                const allRecords = [...banRecords, ...unbanRecords].sort((a, b) => {
                    const timeA = a.banned_at || a.unbanned_at || '';
                    const timeB = b.banned_at || b.unbanned_at || '';
                    return new Date(timeB) - new Date(timeA);
                });

                count.textContent = '(共 ' + allRecords.length + ' 条记录)';

                if (allRecords.length === 0) {
                    list.innerHTML = '<div class="empty-records"><i class="fas fa-ban"></i>暂无封禁记录</div>';
                    return;
                }

                list.innerHTML = allRecords.map(record => {
                    const isBan = record.banned_user !== undefined;
                    const user = isBan ? record.banned_user : record.unbanned_user;
                    const admin = isBan ? record.banned_by : record.unbanned_by;
                    const time = isBan ? record.banned_at : record.unbanned_at;
                    const reason = record.reason || '未说明';

                    return '<div class="ban-record-item"><div class="record-header"><span class="record-user">👤 ' + escapeHtml(user) + '</span><span class="record-admin">执行者: <span>' + escapeHtml(admin) + '</span></span></div><div class="record-reason">📝 ' + escapeHtml(reason) + '</div><div class="record-time">🕐 ' + formatTime(time) + '</div></div>';
                }).join('');

            } catch (err) {
                list.innerHTML = '<div class="empty-records" style="color:#EF4444;"><i class="fas fa-exclamation-triangle"></i>加载失败: ' + err.message + '</div>';
            }
        }

        function hideBanRecords() {
            const modal = byId('banRecordsModal');
            if (modal) {
                modal.classList.remove('active');
                document.body.style.overflow = '';
            }
        }

        // ========================================================================
        //  UI 更新
        // ========================================================================
        function updateUI() {
            const loggedIn = isLoggedIn();
            const username = getCurrentUser();

            const sidebarUsername = byId('sidebarUsername');
            const sidebarUserRole = byId('sidebarUserRole');
            const userAvatar = byId('userAvatar');
            const navLogin = byId('navLogin');
            const navLogout = byId('navLogout');
            const navLoginText = byId('navLoginText');
            const forumPostForm = byId('forumPostForm');

            if (loggedIn && username) {
                const colorClass = getRoleColorClass(username);
                sidebarUsername.innerHTML = '<span class="' + colorClass + '">' + username + '</span>';
                const role = getRole(username);
                let roleText = '';
                if (currentUserBanned) { roleText = '🚫 已封禁'; } else if (role === 'owner') { roleText =
                    '👑 站长'; } else if (role === 'official') { roleText = '🏛️ 官方'; } else if (role ===
                    'teacher') { roleText = '👨‍🏫 老师'; } else if (role === 'vip') { roleText =
                    '⭐ VIP用户'; } else if (role === 'admin') { roleText = '🔑 管理员'; } else { roleText =
                    '👤 用户'; }
                sidebarUserRole.textContent = roleText;
                userAvatar.innerHTML = '<i class="fas fa-user-check"></i>';
                navLogin.style.display = 'none';
                navLogout.style.display = 'flex';
                navLoginText.textContent = '登录';
                if (forumPostForm) forumPostForm.style.display = currentUserBanned ? 'none' : 'block';
                byId('loginStatusText').textContent = '✅ ' + username + (currentUserBanned ?
                    ' (已封禁)' : '');
            } else {
                sidebarUsername.textContent = '未登录';
                sidebarUserRole.textContent = '🔒 请登录';
                userAvatar.innerHTML = '<i class="fas fa-user"></i>';
                navLogin.style.display = 'flex';
                navLogout.style.display = 'none';
                navLoginText.textContent = '登录';
                if (forumPostForm) forumPostForm.style.display = 'none';
                byId('loginStatusText').textContent = '🔒 未登录';
            }
        }

        // ========================================================================
        //  认证模态框控制
        // ========================================================================
        function openAuthModal(mode = 'login') {
            const modal = byId('authModal');
            const loginForm = byId('loginForm');
            const registerForm = byId('registerForm');
            if (!modal) return;
            if (mode === 'login') {
                loginForm.classList.remove('hidden');
                registerForm.classList.add('hidden');
                document.querySelectorAll('.error-text').forEach(el => el.classList.remove('show'));
            } else {
                loginForm.classList.add('hidden');
                registerForm.classList.remove('hidden');
                document.querySelectorAll('.error-text').forEach(el => el.classList.remove('show'));
            }
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }

        function closeAuthModal() {
            byId('authModal').classList.remove('active');
            document.body.style.overflow = '';
            document.querySelectorAll('#authModal input').forEach(el => el.value = '');
            document.querySelectorAll('.error-text').forEach(el => el.classList.remove('show'));
        }

        // ========================================================================
        //  公告发布模态框
        // ========================================================================
        function openAnnouncementModal() {
            byId('announcementModal').classList.add('active');
            document.body.style.overflow = 'hidden';
            byId('announcementModalTitle').value = '';
            byId('announcementModalContent').value = '';
            byId('announcementModalTitle').focus();
        }

        function closeAnnouncementModal() {
            byId('announcementModal').classList.remove('active');
            document.body.style.overflow = '';
        }

        // ========================================================================
        //  页面切换
        // ========================================================================
                /* switchPage 见文件顶部的多页面兼容层 */

        // ========================================================================
        //  文件上传
        // ========================================================================
        let selectedCategory = '语文';

        async function handleUploadFiles(fileList) {
            if (!isLoggedIn()) { showToast('⚠️ 请先登录再上传文件', 'error', 3000); return; }
            if (currentUserBanned) { showToast('⚠️ 您已被封禁，无法上传文件', 'error', 3000); return; }

            const currentUser = getCurrentUser();
            const hasUploadBan = !(await checkUserHasPermission(currentUser, 'upload'));
            if (hasUploadBan) { showToast('⚠️ 您已被禁止上传文件', 'error', 3000); return; }

            const selectedCatEl = document.querySelector('#uploadCategorySelector .cat-option.selected');
            const category = selectedCatEl ? selectedCatEl.dataset.cat : '其他';

            for (const file of Array.from(fileList)) {
                if (file.size > 10 * 1024 * 1024) {
                    showToast('❌ ' + file.name + ' 超过 10MB 限制', 'error');
                    continue;
                }
                try {
                    const uploadResult = await uploadFileToStorage(file, file.name);
                    const fileData = {
                        file_name: file.name,
                        file_size: file.size,
                        file_type: file.name.split('.').pop() || 'unknown',
                        file_path: uploadResult.filePath,
                        uploaded_by: currentUser,
                        status: 'pending',
                        is_admin: isAdmin(currentUser),
                        category: category
                    };
                    await createFileRecord(fileData);
                    showToast('✅ ' + file.name + ' 已上传 (' + category + ')，等待审核', 'success', 3000);
                    if (isAdmin(currentUser)) {
                        const files = await fetchFiles();
                        const newFile = files.find(f => f.file_name === file.name && f.uploaded_by === currentUser);
                        if (newFile) {
                            await updateFileStatus(newFile.id, 'approved', currentUser);
                            showToast('✅ ' + file.name + ' 已自动通过审核（管理员）', 'success', 2000);
                        }
                    }
                    clearCache();
                    await refreshAll();
                } catch (err) {
                    showToast('❌ ' + file.name + ' 上传失败: ' + err.message, 'error');
                }
            }
        }

        // ========================================================================
        //  通知功能
        // ========================================================================
        async function sendNotification(targetUser, sentBy, title, content) {
            if (!targetUser || !title || !content) throw new Error('请填写完整信息');
            await supabaseRequest('/notifications', { method: 'POST', body: JSON.stringify({ target_user: targetUser,
                    sent_by: sentBy, title: title.trim(), content: content.trim(), is_read: false }) });
            messagesCache = null;
            return { success: true };
        }

        function showSendNotificationModal() {
            getUserList().then(users => {
                const currentUser = getCurrentUser();
                const availableUsers = users.filter(u => u.username !== currentUser);
                if (availableUsers.length === 0) { showToast('没有其他用户可发送通知', 'info'); return; }
                const overlay = document.createElement('div');
                overlay.style.cssText =
                    'position: fixed; inset: 0; background: rgba(0,0,0,0.40); backdrop-filter: blur(8px); z-index: 99999; display: flex; align-items: center; justify-content: center; animation: fadeInOverlay 0.25s ease;';
                const modal = document.createElement('div');
                modal.style.cssText =
                    'background: #fff; border-radius: 16px; padding: 28px 24px 24px; max-width: 500px; width: 92%; max-height: 85vh; box-shadow: 0 24px 64px rgba(0,0,0,0.20); animation: scaleIn 0.3s ease; display: flex; flex-direction: column;';
                const userOptions = availableUsers.map(u => '<option value="' + u.username + '">' + u.username +
                    '</option>').join('');
                modal.innerHTML =
                    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;"><h3 style="font-size:18px;font-weight:700;"><i class="fas fa-bell" style="color:var(--primary);"></i> 发送通知</h3><button id="closeNotifModalBtn" style="background:none;border:none;font-size:24px;cursor:pointer;color:var(--text-light);">&times;</button></div><div style="flex:1;overflow-y:auto;"><div style="margin-bottom:12px;"><label style="font-size:13px;font-weight:600;color:var(--text-secondary);display:block;margin-bottom:4px;">发送给</label><select id="notifTargetUser" style="width:100%;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;font-size:14px;font-family:var(--font);outline:none;background:#f8fafc;">' +
                    userOptions +
                    '</select></div><div style="margin-bottom:12px;"><label style="font-size:13px;font-weight:600;color:var(--text-secondary);display:block;margin-bottom:4px;">标题</label><input type="text" id="notifTitle" placeholder="通知标题..." maxlength="100" style="width:100%;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;font-size:14px;font-family:var(--font);outline:none;background:#f8fafc;"></div><div style="margin-bottom:12px;"><label style="font-size:13px;font-weight:600;color:var(--text-secondary);display:block;margin-bottom:4px;">内容</label><textarea id="notifContent" placeholder="通知内容..." rows="4" style="width:100%;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;font-size:14px;font-family:var(--font);outline:none;background:#f8fafc;resize:vertical;"></textarea></div></div><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px;"><button id="cancelNotifBtn" style="padding:8px 24px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;font-family:var(--font);background:#F1F3F5;color:var(--text-secondary);">取消</button><button id="sendNotifBtn" style="padding:8px 24px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;font-family:var(--font);background:var(--gradient);color:#fff;">发送</button></div>';
                overlay.appendChild(modal);
                document.body.appendChild(overlay);
                byId('closeNotifModalBtn').addEventListener('click', () => overlay.remove());
                byId('cancelNotifBtn').addEventListener('click', () => overlay.remove());
                overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
                byId('sendNotifBtn').addEventListener('click', async () => {
                    const targetUser = byId('notifTargetUser').value;
                    const title = byId('notifTitle').value.trim();
                    const content = byId('notifContent').value.trim();
                    const currentUser = getCurrentUser();
                    if (!title || !content) { showToast('⚠️ 请填写标题和内容', 'error'); return; }
                    const btn = byId('sendNotifBtn');
                    btn.disabled = true;
                    btn.textContent = '发送中...';
                    try {
                        await sendNotification(targetUser, currentUser, title, content);
                        showToast('✅ 通知已发送给 ' + targetUser, 'success');
                        overlay.remove();
                    } catch (err) { showToast('❌ ' + err.message, 'error'); } finally { btn.disabled = false;
                        btn.textContent = '发送'; }
                });
            }).catch(err => { showToast('❌ ' + err.message, 'error'); });
        }

        // ========================================================================
        //  初始化
        // ========================================================================
        // 脚本在 body 末尾执行，先拿上次的快照把侧边栏画出来，
        // refreshAll 再在后台校准；数据没变就不会看到任何跳动。
        restorePortalData();
        restoreSidebarSnapshot();

        document.addEventListener('DOMContentLoaded', async () => {
            await initStorage();

            const sidebarToggle = byId('sidebarToggle');
            const sidebar = byId('sidebar');

            sidebarToggle.addEventListener('click', () => {
                sidebar.classList.toggle('open');
                sidebarToggle.innerHTML = sidebar.classList.contains('open') ? '<i class="fas fa-times"></i>' :
                    '<i class="fas fa-bars"></i>';
            });

            byId('mainContent').addEventListener('click', () => {
                if (window.innerWidth <= 768 && sidebar.classList.contains('open')) {
                    sidebar.classList.remove('open');
                    sidebarToggle.innerHTML = '<i class="fas fa-bars"></i>';
                }
            });

            document.querySelectorAll('.nav-item[data-page]').forEach(item => {
                item.addEventListener('click', (e) => {
                    e.preventDefault();
                    const page = item.dataset.page;
                    if (page === 'admin' && !isLoggedIn()) { showToast('⚠️ 请先登录', 'error'); return; }
                    if (page === 'admin' && !isAdmin(getCurrentUser())) { showToast(
                        '⚠️ 没有管理员权限', 'error'); return; }
                    if (page === 'messages' && !isLoggedIn()) { showToast('⚠️ 请先登录查看私信',
                        'error'); return; }
                    switchPage(page);
                });
            });

            byId('navLogin').addEventListener('click', () => {
                if (isLoggedIn()) {} else { openAuthModal('login'); }
            });

            byId('navLogout').addEventListener('click', () => {
                if (confirm('确定要登出吗？')) {
                    clearSession();
                    currentUserBanned = false;
                    fileUploaderBanCache = {};
                    announcementAuthorBanCache = {};
                    clearCache();
                    messagesCache = null;
                    showToast('👋 已登出', 'info', 1500);
                    switchPage('home');
                    refreshAll();
                }
            });

            // ---- 发布公告 ----
            byId('publishAnnouncementBtn').addEventListener('click', () => {
                if (!isLoggedIn()) { showToast('⚠️ 请先登录', 'error'); return; }
                if (currentUserBanned) { showToast('⚠️ 您已被封禁', 'error'); return; }
                const role = getRole(getCurrentUser());
                if (role !== 'admin' && role !== 'owner' && role !== 'official' && role !== 'teacher') {
                    showToast('⚠️ 只有管理员可以发布公告', 'error');
                    return;
                }
                openAnnouncementModal();
            });

            byId('announcementModalClose').addEventListener('click', closeAnnouncementModal);
            byId('announcementModalCancel').addEventListener('click', closeAnnouncementModal);
            byId('announcementModal').addEventListener('click', (e) => {
                if (e.target === e.currentTarget) closeAnnouncementModal();
            });

            byId('announcementModalSubmit').addEventListener('click', async () => {
                const title = byId('announcementModalTitle').value.trim();
                const content = byId('announcementModalContent').value.trim();
                if (!title || !content) { showToast('⚠️ 标题和内容不能为空', 'error'); return; }
                const btn = byId('announcementModalSubmit');
                btn.disabled = true;
                btn.textContent = '发布中...';
                try {
                    await publishAnnouncement(title, content, getCurrentUser());
                    showToast('✅ 公告发布成功！', 'success', 2000);
                    closeAnnouncementModal();
                    clearCache();
                    await loadAnnouncements();
                } catch (err) { showToast('❌ ' + err.message, 'error'); } finally { btn.disabled = false;
                    btn.textContent = '发布'; }
            });

            byId('announcementModalTitle').addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault();
                    byId('announcementModalContent').focus(); }
            });
            byId('announcementModalContent').addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault();
                    byId('announcementModalSubmit').click(); }
            });

            // ---- 私信 ----
            byId('newMessageBtn').addEventListener('click', openChatModal);
            byId('chatModalClose').addEventListener('click', closeChatModal);
            byId('chatModalCancel').addEventListener('click', closeChatModal);
            byId('chatModal').addEventListener('click', function(e) {
                if (e.target === this) closeChatModal();
            });

            byId('chatModalSend').addEventListener('click', async function() {
                const targetUser = byId('chatTargetUser').value;
                const title = byId('chatTitle').value.trim();
                const content = byId('chatContent').value.trim();
                const currentUser = getCurrentUser();
                if (!targetUser) { showToast('⚠️ 请选择收件人', 'error'); return; }
                if (!title) { showToast('⚠️ 请输入标题', 'error'); return; }
                if (!content) { showToast('⚠️ 请输入内容', 'error'); return; }
                this.disabled = true;
                this.textContent = '发送中...';
                try {
                    await sendPrivateMessage(targetUser, currentUser, title, content);
                    showToast('✅ 私信已发送给 ' + targetUser, 'success', 2000);
                    closeChatModal();
                    messagesCache = null;
                    await renderMessages();
                } catch (err) {
                    showToast('❌ ' + err.message, 'error');
                } finally {
                    this.disabled = false;
                    this.innerHTML = '<i class="fas fa-paper-plane"></i> 发送';
                }
            });

            byId('refreshMessagesBtn').addEventListener('click', async function() {
                this.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                this.disabled = true;
                messagesCache = null;
                await renderMessages();
                this.innerHTML = '<i class="fas fa-sync-alt"></i> 刷新';
                this.disabled = false;
                showToast('✅ 已刷新', 'success', 1000);
            });

            // ---- 讨论区 ----
            byId('showForumPostBtn').addEventListener('click', () => {
                if (!isLoggedIn()) { showToast('⚠️ 请先登录', 'error'); return; }
                if (currentUserBanned) { showToast('⚠️ 您已被封禁', 'error'); return; }
                const form = byId('forumPostForm');
                form.style.display = form.style.display === 'none' ? 'block' : 'none';
                if (form.style.display === 'block') {
                    byId('forumPostTitle').focus();
                }
            });

            byId('cancelForumPostBtn').addEventListener('click', () => {
                byId('forumPostForm').style.display = 'none';
                byId('forumPostTitle').value = '';
                byId('forumPostContent').value = '';
            });

            byId('publishForumPostBtn').addEventListener('click', async () => {
                const title = byId('forumPostTitle').value.trim();
                const content = byId('forumPostContent').value.trim();
                if (!isLoggedIn()) { showToast('⚠️ 请先登录', 'error'); return; }
                if (currentUserBanned) { showToast('⚠️ 您已被封禁', 'error'); return; }
                if (!title || !content) { showToast('⚠️ 标题和内容不能为空', 'error'); return; }
                try {
                    await publishForumPost(title, content, getCurrentUser());
                    showToast('✅ 帖子发布成功！', 'success', 2000);
                    byId('forumPostTitle').value = '';
                    byId('forumPostContent').value = '';
                    byId('forumPostForm').style.display = 'none';
                    clearCache();
                    await renderForum();
                } catch (err) { showToast('❌ ' + err.message, 'error'); }
            });

            // ---- 刷新按钮 ----
            byId('refreshHomeBtn').addEventListener('click', async () => {
                const btn = byId('refreshHomeBtn');
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                btn.disabled = true;
                clearCache();
                await loadAnnouncements();
                btn.innerHTML = '<i class="fas fa-sync-alt"></i> 刷新';
                btn.disabled = false;
                showToast('✅ 已刷新', 'success', 1000);
            });

            byId('refreshForumBtn').addEventListener('click', async () => {
                const btn = byId('refreshForumBtn');
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                btn.disabled = true;
                clearCache();
                await renderForum();
                btn.innerHTML = '<i class="fas fa-sync-alt"></i> 刷新';
                btn.disabled = false;
                showToast('✅ 已刷新', 'success', 1000);
            });

            byId('refreshFilesBtn').addEventListener('click', async () => {
                const btn = byId('refreshFilesBtn');
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                btn.disabled = true;
                clearCache();
                await refreshAll();
                btn.innerHTML = '<i class="fas fa-sync-alt"></i> 刷新';
                btn.disabled = false;
                showToast('✅ 已刷新', 'success', 1000);
            });

            byId('refreshAnnouncementsBtn').addEventListener('click', async () => {
                const btn = byId('refreshAnnouncementsBtn');
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                btn.disabled = true;
                clearCache();
                await loadAnnouncements();
                btn.innerHTML = '<i class="fas fa-sync-alt"></i> 刷新';
                btn.disabled = false;
                showToast('✅ 公告已刷新', 'success', 1000);
            });

            byId('refreshOstracismBtn').addEventListener('click', async function() {
                this.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                this.disabled = true;
                CACHE.ostracism = null;
                await renderOstracism();
                this.innerHTML = '<i class="fas fa-sync-alt"></i> 刷新';
                this.disabled = false;
                showToast('✅ 已刷新', 'success', 1000);
            });

            // ---- 文件分类筛选 ----
            document.querySelectorAll('.filter-cat-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.querySelectorAll('.filter-cat-btn').forEach(b => {
                        b.style.background = '#f1f3f5';
                        b.style.color = 'var(--text-secondary)';
                    });
                    btn.style.background = 'var(--primary)';
                    btn.style.color = '#fff';
                    currentCategory = btn.dataset.category;
                    renderFiles(allFiles);
                });
            });

            byId('searchInput').addEventListener('input', (e) => {
                searchQuery = e.target.value;
                renderFiles(allFiles);
            });

            // ---- 上传 ----
            const uploadZone = byId('uploadZone');
            const fileInput = byId('fileInput');

            uploadZone.addEventListener('click', () => {
                if (!isLoggedIn()) { showToast('⚠️ 请先登录再上传文件', 'error', 3000); return; }
                if (currentUserBanned) { showToast('⚠️ 您已被封禁，无法上传文件', 'error', 3000); return; }
                fileInput.click();
            });

            uploadZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                if (isLoggedIn() && !currentUserBanned) uploadZone.classList.add('dragover');
            });
            uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
            uploadZone.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadZone.classList.remove('dragover');
                if (!isLoggedIn()) { showToast('⚠️ 请先登录再上传文件', 'error', 3000); return; }
                if (currentUserBanned) { showToast('⚠️ 您已被封禁，无法上传文件', 'error', 3000); return; }
                if (e.dataTransfer.files.length > 0) handleUploadFiles(e.dataTransfer.files);
            });

            fileInput.addEventListener('change', (e) => {
                if (e.target.files.length > 0) { handleUploadFiles(e.target.files);
                    e.target.value = ''; }
            });

            document.querySelectorAll('#uploadCategorySelector .cat-option').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.querySelectorAll('#uploadCategorySelector .cat-option').forEach(b => b
                        .classList.remove('selected'));
                    btn.classList.add('selected');
                    selectedCategory = btn.dataset.cat;
                });
            });

            // ---- 管理面板 ----
            byId('adminReviewBtn').addEventListener('click', () => { switchPage('admin'); });
            byId('adminBanBtn').addEventListener('click', showBanUserSelector);
            byId('adminReportsBtn').addEventListener('click', openReportsReview);
            byId('adminNotifBtn').addEventListener('click', showSendNotificationModal);
            byId('adminBanRecordsBtn').addEventListener('click', showBanRecords);
            byId('adminPermissionBtn').addEventListener('click', openPermissionModal);
            byId('showBanRecordsBtn').addEventListener('click', showBanRecords);

            // ---- 权限管理模态框 ----
            byId('permissionModalClose').addEventListener('click', closePermissionModal);
            byId('permissionModalCancel').addEventListener('click', closePermissionModal);
            byId('permissionModal').addEventListener('click', function(e) {
                if (e.target === this) closePermissionModal();
            });
            byId('permissionModalSubmit').addEventListener('click', submitPermission);

            // ---- 认证 ----
            byId('switchToRegister').addEventListener('click', (e) => { e.preventDefault();
                openAuthModal('register'); });
            byId('switchToLogin').addEventListener('click', (e) => { e.preventDefault();
                openAuthModal('login'); });
            byId('authModalClose').addEventListener('click', closeAuthModal);
            byId('authModal').addEventListener('click', (e) => { if (e.target === e.currentTarget)
                    closeAuthModal(); });
            document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAuthModal(); });

            // ---- 登录 ----
            byId('loginSubmitBtn').addEventListener('click', async () => {
                const username = byId('loginUsername').value.trim();
                const password = byId('loginPassword').value;
                const usernameError = byId('loginUsernameError');
                const passwordError = byId('loginPasswordError');
                if (usernameError) usernameError.classList.remove('show');
                if (passwordError) passwordError.classList.remove('show');
                if (!username) { if (usernameError) { usernameError.textContent = '请输入用户名';
                        usernameError.classList.add('show'); } return; }
                if (!password) { if (passwordError) { passwordError.textContent = '请输入密码';
                        passwordError.classList.add('show'); } return; }
                const btn = byId('loginSubmitBtn');
                btn.disabled = true;
                btn.textContent = '登录中...';
                try {
                    await login(username, password);
                    closeAuthModal();
                    const role = getRole(username);
                    const roleText = role === 'owner' ? '👑 站长' : role === 'official' ? '🏛️ 官方' : role ===
                        'teacher' ? '👨‍🏫 老师' : role === 'vip' ? '⭐ VIP用户' : role === 'admin' ? '🔑 管理员' :
                        '👤 用户';
                    showToast('✅ 欢迎回来，' + username + '！(' + roleText + ')', 'success', 2000);
                    fileUploaderBanCache = {};
                    announcementAuthorBanCache = {};
                    clearCache();
                    messagesCache = null;
                    await refreshAll();
                } catch (err) {
                    showToast('❌ ' + err.message, 'error', 3000);
                    if (err.message.includes('被封禁') && passwordError) { passwordError.textContent = err
                            .message;
                        passwordError.classList.add('show'); } else if (err.message.includes('用户名或密码') &&
                        passwordError) { passwordError.textContent = err.message;
                        passwordError.classList.add('show'); }
                } finally { btn.disabled = false;
                    btn.textContent = '登 录'; }
            });

            byId('loginPassword').addEventListener('keydown', (e) => { if (e.key === 'Enter' &&
                    byId('loginSubmitBtn')) byId('loginSubmitBtn')
                .click(); });
            byId('loginUsername').addEventListener('keydown', (e) => { if (e.key === 'Enter' &&
                    byId('loginSubmitBtn')) byId('loginSubmitBtn')
                .click(); });

            // ---- 注册 ----
            byId('registerSubmitBtn').addEventListener('click', async () => {
                const username = byId('registerUsername').value.trim();
                const password = byId('registerPassword').value;
                const confirm = byId('registerPasswordConfirm').value;
                const usernameError = byId('registerUsernameError');
                const passwordError = byId('registerPasswordError');
                const confirmError = byId('registerPasswordConfirmError');
                if (usernameError) usernameError.classList.remove('show');
                if (passwordError) passwordError.classList.remove('show');
                if (confirmError) confirmError.classList.remove('show');
                if (!username || username.length < 3) { if (usernameError) { usernameError.textContent =
                            '用户名至少 3 个字符';
                        usernameError.classList.add('show'); } return; }
                if (!password || password.length < 6) { if (passwordError) { passwordError.textContent =
                            '密码至少 6 位';
                        passwordError.classList.add('show'); } return; }
                if (password !== confirm) { if (confirmError) { confirmError.textContent = '两次输入密码不一致';
                        confirmError.classList.add('show'); } return; }
                const btn = byId('registerSubmitBtn');
                btn.disabled = true;
                btn.textContent = '注册中...';
                try {
                    await register(username, password, confirm);
                    closeAuthModal();
                    showToast('🎉 注册成功！请登录', 'success', 2000);
                    openAuthModal('login');
                    byId('loginUsername').value = username;
                } catch (err) {
                    showToast('❌ ' + err.message, 'error', 3000);
                    if (err.message.includes('用户名') && usernameError) { usernameError.textContent = err
                            .message;
                        usernameError.classList.add('show'); }
                } finally { btn.disabled = false;
                    btn.textContent = '注 册'; }
            });

            byId('registerPasswordConfirm').addEventListener('keydown', (e) => { if (e.key ===
                    'Enter' && byId('registerSubmitBtn')) byId(
                    'registerSubmitBtn').click(); });

            // ---- 删除 ----
            byId('modalCancelBtn').addEventListener('click', hideDeleteFileModal);
            byId('modalConfirmBtn').addEventListener('click', confirmDeleteFile);
            byId('deleteModal').addEventListener('click', (e) => { if (e.target === e
                    .currentTarget) hideDeleteFileModal(); });

            byId('deleteAnnouncementCancelBtn').addEventListener('click',
                hideDeleteAnnouncementModal);
            byId('deleteAnnouncementConfirmBtn').addEventListener('click',
                confirmDeleteAnnouncement);
            byId('deleteAnnouncementModal').addEventListener('click', (e) => { if (e.target === e
                    .currentTarget) hideDeleteAnnouncementModal(); });

            byId('banRecordsModalClose').addEventListener('click', hideBanRecords);
            byId('banRecordsModalCloseBtn').addEventListener('click', hideBanRecords);
            byId('banRecordsModal').addEventListener('click', (e) => { if (e.target === e
                    .currentTarget) hideBanRecords(); });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    hideDeleteFileModal();
                    hideDeleteAnnouncementModal();
                    hideBanRecords();
                    closeAuthModal();
                    closeAnnouncementModal();
                    closeChatModal();
                    closePermissionModal();
                }
            });

            try { await refreshAll(); } catch (err) {
                console.error('初始化加载失败:', err);
                showToast('加载失败: ' + err.message, 'error', 5000);
            }

            initPageShell();

            console.log('✅ 单县一中资源站已启动！（陶片放逐版 · 多页面版）');
            console.log('⭐ VIP用户: ' + VIP_USERS.join(', '));
            console.log('🔑 管理员: ' + ADMIN_USERS.join(', '));
            console.log('🏛️ 陶片放逐系统已上线');
            console.log('💬 私信红点已添加');
            console.log('© 2026 单县一中资源站');
        });
    
