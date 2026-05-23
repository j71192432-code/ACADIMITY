const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

// 1. Navigation logic for header welcome message
const navInsert = `
                sections.forEach(s => s.classList.remove('active'));
                if(targetSection) {
                    targetSection.classList.add('active');
                }

                // Hide welcome message on non-home sections
                const headerLeft = document.querySelector('.header-left');
                const header = document.querySelector('.header');
                if (headerLeft && header) {
                    if (target === 'home') {
                        headerLeft.style.display = 'block';
                        header.style.justifyContent = 'space-between';
                    } else {
                        headerLeft.style.display = 'none';
                        header.style.justifyContent = 'flex-end';
                    }
                }
`;

html = html.replace(
    /sections\.forEach\(s => s\.classList\.remove\('active'\)\);\s*if\(targetSection\) {\s*targetSection\.classList\.add\('active'\);\s*}/,
    navInsert
);

// 2. Schedule table full height without scroll
html = html.replace(
    /<div style="overflow-x: auto;">\s*<table class="schedule-table">/,
    '<div style="overflow-x: auto; flex: 1; min-height: 0;">\n                        <table class="schedule-table">'
);

fs.writeFileSync('index.html', html);
console.log('HTML updated.');
