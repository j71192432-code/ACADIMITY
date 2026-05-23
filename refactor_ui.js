const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

// 1. Extract Profile and Bell from Right Column
const profileRegex = /\s*<!-- Header part of left column -->\s*<div style="display: flex; justify-content: space-between; align-items: center;">([\s\S]*?<!-- Dropdown menu -->[\s\S]*?<\/div>\s*<\/div>\s*<\/div>)/;
const profileMatch = html.match(profileRegex);

if (profileMatch) {
    const profileContent = profileMatch[1];
    
    // Remove it from the Right Column
    html = html.replace(profileRegex, '');
    
    // 2. Replace Search Bar with Profile and Bell
    const searchBarRegex = /<!-- Right: Search bar -->\s*<div class="header-right" style="display: flex; align-items: center; gap: 20px;">\s*<!-- Search bar -->\s*<div class="search-bar">\s*<i class="fa-solid fa-magnifying-glass"><\/i>\s*<input type="text" placeholder="Search courses">\s*<\/div>\s*<\/div>/;
    
    const newHeaderRight = `<!-- Right: Profile & Bell -->
                <div class="header-right" style="display: flex; align-items: center; gap: 20px;">` + profileContent + `\n                </div>`;
                
    html = html.replace(searchBarRegex, newHeaderRight);
} else {
    console.log('Profile match not found!');
}

// 3. Adjust LEFT COLUMN container
html = html.replace(
    /<div style="display: flex; flex-direction: column; gap: 30px; padding-right: 40px; border-right: 1px solid var\(--sidebar-border\);">/,
    '<div style="display: flex; flex-direction: column; gap: 20px; padding-right: 30px;">'
);

// 4. Adjust Courses grid and cards
html = html.replace(
    /<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">/,
    '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">'
);
// Replace course card height & padding
html = html.replace(/padding: 24px; border-radius: var\(--radius-xl\); height: 180px;/g, 'padding: 16px; border-radius: var(--radius-xl); height: 130px;');
// Replace course image height & bottom
html = html.replace(/height: 140px; width: auto; object-fit: contain; pointer-events: none; z-index: 1;/g, 'height: 90px; width: auto; object-fit: contain; pointer-events: none; z-index: 1; bottom: 5px;');

// 5. Adjust Planning Gap and Margins
html = html.replace(
    /margin-bottom: 16px; margin-top: 10px;/,
    'margin-bottom: 12px;'
);
html = html.replace(
    /<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">/g,
    '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">'
);
// Planning cards padding
html = html.replace(/padding: 14px 20px;/g, 'padding: 10px 16px;');

// 6. Adjust RIGHT COLUMN container
html = html.replace(
    /<div style="display: flex; flex-direction: column; gap: 40px; padding-left: 40px;">/,
    '<div style="display: flex; flex-direction: column; gap: 20px; padding-left: 30px;">'
);

// 7. Statistics Header Margin
html = html.replace(
    /<h3 style="font-size: 20px; font-weight: 700; color: #1E293B; margin: 0 0 20px 0; font-family: 'Outfit';">Statistics<\/h3>/,
    '<h3 style="font-size: 20px; font-weight: 700; color: #1E293B; margin: 0 0 12px 0; font-family: \'Outfit\';">Statistics</h3>'
);

// Statistics Grid
html = html.replace(
    /<!-- Statistics Widget -->\s*<div>\s*<h3([\s\S]*?)<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">/,
    '<!-- Statistics Widget -->\n                        <div>\n                            <h3$1<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">'
);

// Statistics Cards Min-Height and Padding
html = html.replace(/padding: 22px 18px; display: flex; flex-direction: column; justify-content: space-between; min-height: 140px;/g, 'padding: 16px 14px; display: flex; flex-direction: column; justify-content: space-between; min-height: 110px;');

// 8. Activity
html = html.replace(
    /<div style="display: flex; flex-direction: column; gap: 20px;">/,
    '<div style="display: flex; flex-direction: column; gap: 12px;">'
);
html = html.replace(
    /min-height: 250px;/,
    'min-height: 200px;'
);

// Save back
fs.writeFileSync('index.html', html);
console.log('UI refactored successfully.');
