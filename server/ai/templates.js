export const RESUME_LATEX_TEMPLATE = String.raw`\documentclass[letterpaper,11pt]{article}

%-------------------- PACKAGES --------------------
\usepackage[empty]{fullpage}
\usepackage{titlesec}
\usepackage{enumitem}
\usepackage[hidelinks]{hyperref}
\usepackage{fancyhdr}
\usepackage{fontawesome5}

%-------------------- HEADER & FOOTER --------------------
\pagestyle{fancy}
\fancyhf{}
\renewcommand{\headrulewidth}{0pt}
\renewcommand{\footrulewidth}{0pt}
\setlength{\headheight}{14pt}

%-------------------- PAGE MARGINS --------------------
\addtolength{\oddsidemargin}{-0.5in}
\addtolength{\textwidth}{1in}
\addtolength{\topmargin}{-.7in}
\addtolength{\textheight}{1.35in}

\setlength{\parindent}{0pt}
\setlength{\parskip}{1pt}

%-------------------- SECTION FORMATTING --------------------
\titleformat{\section}
{\normalsize\bfseries\uppercase}
{}{0em}{}[\titlerule]

\titlespacing{\section}{0pt}{6pt}{3pt}

%-------------------- LIST FORMATTING --------------------
\setlist[itemize]{
    leftmargin=*,
    noitemsep,
    topsep=0pt
}

%========================================================
%                    DOCUMENT START
%========================================================

\begin{document}

%%CONTENT%%

\end{document}`;

export const getTemplate = () => RESUME_LATEX_TEMPLATE;
