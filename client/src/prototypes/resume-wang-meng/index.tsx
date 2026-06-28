/**
 * @name 王萌简历原型
 */
import React from 'react';
import './style.css';

type Metric = {
    value: string;
    label: string;
};

type Experience = {
    company: string;
    companyMeta: string;
    role: string;
    period: string;
    location: string;
    summary: string;
    bullets: string[];
    metrics?: Metric[];
};

type Skill = {
    label: string;
    level: 'expert' | 'proficient' | 'familiar';
};

type Tool = {
    name: string;
    use: string;
};

const profile = {
    name: '王萌',
    nameEn: 'WANG MENG',
    title: '市场推广 / 品牌建设',
    titleEn: 'Marketing & Brand Specialist',
    location: '成都 · 成华区',
    age: '30 岁',
    status: 'Open to opportunities',
    statusTone: 'available',
    email: 'w.mgood@163.com',
    phone: '157 1802 5613',
    target: '市场推广 / 品牌建设',
    summary:
        '近 7 年市场推广与品牌建设经验，专注跨境内容本地化（中→英 / 日）与 B2B 品牌从 0 到 1 搭建。曾在 Tenjin 主导英文 / 日文内容运营、在聚龄供应链统筹品牌体系与政府资质申报，兼具内容创作、设计执行与跨部门协同的复合能力。',
};

const highlights = [
    { value: '7', unit: '年', label: '市场推广经验' },
    { value: '200', unit: '万 +', label: '年度贡献商机' },
    { value: '16', unit: '倍', label: '公众号粉丝增长' },
    { value: '2', unit: '项', label: '政府资质申报' },
];

const skills: Skill[] = [
    { label: '跨境内容本地化', level: 'expert' },
    { label: '品牌体系搭建 / VI', level: 'expert' },
    { label: '公众号 / 视频号运营', level: 'expert' },
    { label: '展会与活动统筹', level: 'proficient' },
    { label: '政府资质申报', level: 'proficient' },
    { label: '跨部门协作 / 项目管理', level: 'expert' },
];

const designTools: Tool[] = [
    { name: 'Photoshop', use: '海报 / VI 设计' },
    { name: 'Illustrator', use: '矢量图绘制' },
    { name: 'Premiere', use: '视频剪辑' },
    { name: 'Canva', use: '物料快制' },
    { name: '剪映', use: '短视频' },
    { name: 'Office', use: 'PPT / Excel' },
];

const languages = [
    { name: '中文', level: '母语', mark: '★★★★★' },
    { name: 'English', level: 'CET-6 · 商务流利', mark: '★★★★☆' },
    { name: '日本語', level: '基础 · 辅助本地化', mark: '★★★☆☆' },
];

const experiences: Experience[] = [
    {
        company: 'Tenjin',
        companyMeta: 'Remote · 跨境内容运营',
        role: '市场推广',
        period: '2023.09 — 至今',
        location: 'Remote',
        summary:
            '面向海外用户的产品内容运营，结合 AI 工具提升中→英 / 日翻译与文案生产效率。',
        bullets: [
            '负责 Tenjin 英文 / 日文内容的精准翻译与本地化，结合 AI 工具提升翻译效率与语言自然度，确保跨文化传播效果。',
            '独立运营公众号，结合行业热点与 AI 辅助生产 + 人工调性优化，协助达成粉丝从 60 到 1000+ 的增长目标。',
            '协助 Sales 整理客户名单与需求，输出市场分析表，支撑销售策略与客户分层。',
            '负责公司官网（Doc360 系统）内容更新，确保产品信息、活动动态的时效性，支撑品牌线上专业形象。',
        ],
        metrics: [
            { value: '16×', label: '粉丝增长' },
            { value: '中→英/日', label: '本地化语向' },
        ],
    },
    {
        company: '聚龄供应链',
        companyMeta: '市场专员 / 主管 · 4 年',
        role: '市场推广',
        period: '2019.04 — 2023.02',
        location: '成都',
        summary:
            '负责"聚龄供应链"品牌从 0 到 1 搭建，统筹媒体合作、展会策划、VI 体系与对外传播。',
        bullets: [
            '统筹品牌 0→1 搭建：媒体合作、展会策划与执行、VI 体系设计、对外传播物料的文案撰写与视觉支持，确保品牌调性统一。',
            '建立与行业协会、政府部门常态化沟通机制，成功协助公司获得多项行业奖项，显著提升业内知名度与公信力。',
            '与销售团队紧密协作，输出"政策红利解读 + 客户需求匹配"策略支持，助力销售精准触达高潜力客户。',
            '深度参与成都市「雏鹰企业」「高新技术企业」政策申报全流程，独立完成材料编制、跨部门协调及进度跟进。',
        ],
        metrics: [
            { value: '200 万', label: '年度贡献商机' },
            { value: '0→1', label: '品牌搭建' },
            { value: '2 项', label: '政策资质' },
        ],
    },
    {
        company: '成都诺伯特',
        companyMeta: '市场推广 · 1 年',
        role: '市场推广',
        period: '2018.03 — 2019.03',
        location: '成都',
        summary:
            '负责视频号、公众号及官网的对外内容策划与撰写，搭建品牌基础内容矩阵。',
        bullets: [
            '负责视频号及公众号的对外内容策划与撰写，结合品牌调性与行业热点输出文案。',
            '独立负责公司官网的内容更新与维护，确保产品信息、活动动态等模块的时效性与准确性。',
            '协助销售团队梳理市场客户名单及友商信息，为销售策略制定与客户精准触达提供基础数据支持。',
        ],
    },
];

const education = {
    school: '浙江万里学院',
    major: '环境工程（本科）',
    period: '2012.09 — 2016.06',
    note: '相关课程：高等数学、环境资源学',
};

const recognitions = [
    { year: '2022', title: '「雏鹰企业」', note: '成都市 · 聚龄供应链申报' },
    { year: '2022', title: '「高新技术企业」', note: '成都市 · 聚龄供应链申报' },
    { year: '2019–2022', title: '行业奖项若干', note: '协会推荐与品牌联名' },
];

function levelToWidth(level: Skill['level']): string {
    if (level === 'expert') return '94%';
    if (level === 'proficient') return '76%';
    return '54%';
}

function levelLabel(level: Skill['level']): string {
    if (level === 'expert') return '资深';
    if (level === 'proficient') return '熟练';
    return '入门';
}

function MetricBlock({ metric }: { metric: Metric }) {
    return (
        <div className="resume-metric">
            <div className="resume-metric-value">{metric.value}</div>
            <div className="resume-metric-label">{metric.label}</div>
        </div>
    );
}

function ExperienceCard({ exp, index }: { exp: Experience; index: number }) {
    return (
        <article className="resume-experience" data-experience-index={index}>
            <header className="resume-experience-head">
                <div className="resume-experience-head-main">
                    <p className="resume-experience-eyebrow">
                        <span className="resume-dot" aria-hidden="true" />
                        0{index + 1} · {exp.period}
                    </p>
                    <h3>
                        {exp.role}
                        <span className="resume-experience-divider" aria-hidden="true">
                            ·
                        </span>
                        <span className="resume-experience-company">{exp.company}</span>
                    </h3>
                    <p className="resume-experience-meta">
                        {exp.companyMeta}
                        <span className="resume-experience-divider" aria-hidden="true">
                            ·
                        </span>
                        {exp.location}
                    </p>
                </div>
                {exp.metrics && exp.metrics.length > 0 ? (
                    <div className="resume-experience-metrics" aria-label="关键业绩">
                        {exp.metrics.map((metric) => (
                            <MetricBlock key={metric.label} metric={metric} />
                        ))}
                    </div>
                ) : null}
            </header>
            <p className="resume-experience-summary">{exp.summary}</p>
            <ul className="resume-experience-bullets">
                {exp.bullets.map((bullet) => (
                    <li key={bullet}>
                        <span className="resume-bullet-mark" aria-hidden="true" />
                        <span>{bullet}</span>
                    </li>
                ))}
            </ul>
        </article>
    );
}

export default function ResumeWangMeng() {
    return (
        <main className="resume-shell" aria-label="王萌简历">
            <div className="resume-toolbar" aria-hidden="true">
                <span>RESUME · WANG MENG</span>
                <span>DESIGN BASE · NOTION WARM · LIGHT GREEN</span>
                <span>FORMAT · A4 · SINGLE PAGE</span>
            </div>

            <article className="resume-page" role="document">
                <header className="resume-header">
                    <div className="resume-header-main">
                        <div className="resume-avatar" aria-hidden="true">
                            <span>王</span>
                        </div>
                        <div className="resume-header-text">
                            <p className="resume-eyebrow">CURRICULUM VITAE · 简历</p>
                            <h1 className="resume-name">
                                {profile.name}
                                <span className="resume-name-en">{profile.nameEn}</span>
                            </h1>
                            <p className="resume-title">
                                <span className="resume-title-tag">{profile.target}</span>
                                <span className="resume-title-divider" aria-hidden="true">
                                  ·
                                </span>
                                <span className="resume-title-en">{profile.titleEn}</span>
                                <span className="resume-title-divider" aria-hidden="true">
                                  ·
                                </span>
                                <span>{profile.age}</span>
                            </p>
                        </div>
                    </div>
                    <div className="resume-header-aside">
                        <p className={`resume-status is-${profile.statusTone}`}>
                            <span className="resume-status-dot" aria-hidden="true" />
                            {profile.status}
                        </p>
                        <dl className="resume-header-meta">
                            <div>
                                <dt>所在地</dt>
                                <dd>{profile.location}</dd>
                            </div>
                            <div>
                                <dt>邮箱</dt>
                                <dd>{profile.email}</dd>
                            </div>
                            <div>
                                <dt>电话</dt>
                                <dd>{profile.phone}</dd>
                            </div>
                        </dl>
                    </div>
                </header>

                <section className="resume-highlights" aria-label="职业关键指标">
                    <div className="resume-highlights-rule" aria-hidden="true" />
                    <p className="resume-highlights-eyebrow">CORE NUMBERS · 核心数字</p>
                    <div className="resume-highlights-grid">
                        {highlights.map((item, idx) => (
                            <div key={item.label} className="resume-highlight">
                                <p className="resume-highlight-index" aria-hidden="true">
                                    0{idx + 1}
                                </p>
                                <p className="resume-highlight-value">
                                    <span>{item.value}</span>
                                    <em>{item.unit}</em>
                                </p>
                                <p className="resume-highlight-label">{item.label}</p>
                            </div>
                        ))}
                    </div>
                </section>

                <div className="resume-body">
                    <aside className="resume-aside" aria-label="个人概览">
                        <section className="resume-section">
                            <h2 className="resume-section-title">
                                <span className="resume-section-num">01</span>
                                <span>个人概览</span>
                            </h2>
                            <p className="resume-summary">{profile.summary}</p>
                        </section>

                        <section className="resume-section">
                            <h2 className="resume-section-title">
                                <span className="resume-section-num">02</span>
                                <span>核心技能</span>
                            </h2>
                            <ul className="resume-skills">
                                {skills.map((skill) => (
                                    <li key={skill.label}>
                                        <div className="resume-skill-head">
                                            <span className="resume-skill-label">{skill.label}</span>
                                            <span className="resume-skill-level">
                                                {levelLabel(skill.level)}
                                            </span>
                                        </div>
                                        <div className="resume-skill-bar" aria-hidden="true">
                                            <span style={{ width: levelToWidth(skill.level) }} />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <section className="resume-section">
                            <h2 className="resume-section-title">
                                <span className="resume-section-num">03</span>
                                <span>设计 / 视频工具</span>
                            </h2>
                            <ul className="resume-tools">
                                {designTools.map((tool) => (
                                    <li key={tool.name}>
                                        <span className="resume-tool-name">{tool.name}</span>
                                        <span className="resume-tool-use">{tool.use}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <section className="resume-section">
                            <h2 className="resume-section-title">
                                <span className="resume-section-num">04</span>
                                <span>语言能力</span>
                            </h2>
                            <ul className="resume-languages">
                                {languages.map((lang) => (
                                    <li key={lang.name}>
                                        <span className="resume-language-name">{lang.name}</span>
                                        <span className="resume-language-mark" aria-hidden="true">
                                            {lang.mark}
                                        </span>
                                        <span className="resume-language-level">{lang.level}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <section className="resume-section">
                            <h2 className="resume-section-title">
                                <span className="resume-section-num">05</span>
                                <span>教育背景</span>
                            </h2>
                            <article className="resume-education-card">
                                <p className="resume-education-school">{education.school}</p>
                                <p className="resume-education-major">{education.major}</p>
                                <p className="resume-education-period">{education.period}</p>
                                <p className="resume-education-note">{education.note}</p>
                            </article>
                        </section>
                    </aside>

                    <section className="resume-main" aria-label="职业经历与荣誉">
                        <section className="resume-section">
                            <h2 className="resume-section-title">
                                <span className="resume-section-num">06</span>
                                <span>职业经历</span>
                                <span className="resume-section-meta">2018.03 — 至今</span>
                            </h2>
                            <div className="resume-experience-list">
                                {experiences.map((exp, index) => (
                                    <ExperienceCard
                                        key={exp.company + exp.period}
                                        exp={exp}
                                        index={index}
                                    />
                                ))}
                            </div>
                        </section>

                        <section className="resume-section">
                            <h2 className="resume-section-title">
                                <span className="resume-section-num">07</span>
                                <span>关键业绩</span>
                            </h2>
                            <ul className="resume-numbers">
                                <li>
                                    <span className="resume-number-value">200<em>万 +</em></span>
                                    <span className="resume-number-label">年度贡献市场商机</span>
                                </li>
                                <li>
                                    <span className="resume-number-value">60→1000<em>+</em></span>
                                    <span className="resume-number-label">公众号粉丝增长</span>
                                </li>
                                <li>
                                    <span className="resume-number-value">2<em>项</em></span>
                                    <span className="resume-number-label">雏鹰 / 高新政策资质</span>
                                </li>
                                <li>
                                    <span className="resume-number-value">8<em>类</em></span>
                                    <span className="resume-number-label">可独立交付的物料形态</span>
                                </li>
                            </ul>
                        </section>

                        <section className="resume-section">
                            <h2 className="resume-section-title">
                                <span className="resume-section-num">08</span>
                                <span>资质与申报</span>
                            </h2>
                            <ul className="resume-recognitions">
                                {recognitions.map((item) => (
                                    <li key={item.title + item.year}>
                                        <span className="resume-recognition-year">{item.year}</span>
                                        <div>
                                            <p className="resume-recognition-title">{item.title}</p>
                                            <p className="resume-recognition-note">{item.note}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    </section>
                </div>

                <footer className="resume-footer">
                    <span>本简历内容根据 王萌 简历生成，联系方式与数据来自原始简历。</span>
                    <span>Last updated · 2026 · Designed with Notion Warm · Light Green.</span>
                </footer>
            </article>
        </main>
    );
}
