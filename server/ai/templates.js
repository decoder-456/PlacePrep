export const JAKE_GUTIERREZ_TEMPLATE = String.raw`%-------------------------
% Resume in LaTeX
% Author : Raghav Kumar Jha
% Template : Jake Gutierrez (sb2nov)
%-------------------------

\documentclass[letterpaper,11pt]{article}

% ---------------- PACKAGES ----------------
\usepackage{latexsym}
\usepackage[empty]{fullpage}
\usepackage{titlesec}
\usepackage{enumitem}
\usepackage[hidelinks]{hyperref}
\usepackage{fancyhdr}
\usepackage[english]{babel}
\usepackage{tabularx}
\usepackage{fontawesome5}
\usepackage{simpleicons}
\usepackage{xcolor}
\usepackage[normalem]{ulem}
\input{glyphtounicode}

% ---------------- PAGE SETUP ----------------
\pagestyle{fancy}
\fancyhf{}
\renewcommand{\headrulewidth}{0pt}
\renewcommand{\footrulewidth}{0pt}

\addtolength{\oddsidemargin}{-0.5in}
\addtolength{\evensidemargin}{-0.5in}
\addtolength{\textwidth}{1in}
\addtolength{\topmargin}{-0.7in}
\addtolength{\textheight}{1.45in}

\raggedright
\raggedbottom
\setlength{\tabcolsep}{0in}
\urlstyle{same}
\pdfgentounicode=1

% ---------------- SECTION FORMAT ----------------
\titleformat{\section}
{\scshape\large\raggedright}
{}{0em}{}
[\color{black}\titlerule]

\titlespacing*{\section}{0pt}{5pt}{3pt}

% ---------------- BULLET STYLE ----------------
\setlist[itemize]{
  label=\textbullet,
  leftmargin=0.15in,
  itemsep=1pt,
  topsep=2pt,
  parsep=0pt,
  partopsep=0pt
}

% ---------------- CUSTOM COMMANDS ----------------
\newcommand{\resumeItem}[1]{\item\small{#1}}

\newcommand{\resumeSubHeadingListStart}{\begin{itemize}[label={}]}
\newcommand{\resumeSubHeadingListEnd}{\end{itemize}}

\newcommand{\resumeItemListStart}{\begin{itemize}}
\newcommand{\resumeItemListEnd}{\end{itemize}}

\newcommand{\resumeSubheading}[4]{
  \item
  \begin{tabular*}{0.97\textwidth}{l@{\extracolsep{\fill}}r}
    \textbf{#1} & #2 \\
    \textit{\small #3} & \textit{\small #4}
  \end{tabular*}\vspace{1pt}
}

\newcommand{\resumeProjectHeading}[2]{
  \item
  \begin{tabular*}{0.97\textwidth}{l@{\extracolsep{\fill}}r}
    \textbf{#1} & #2
  \end{tabular*}\vspace{1pt}
}

% ---------------- DOCUMENT ----------------
\begin{document}
%%CONTENT%%
\end{document}`;

export const getTemplate = (id) => {
  if (id === 'modern') {
    return JAKE_GUTIERREZ_TEMPLATE; // Replace with an actual modern template if requested later
  }
  return JAKE_GUTIERREZ_TEMPLATE;
};
