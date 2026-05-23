const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf8');

const layoutRegex = /(<div class="dashboard-layout" style="display: grid; grid-template-columns: )350px 1fr(; gap: 0; align-items: start;">)/;

const statsRegex = /(\s*<!-- LEFT COLUMN: Statistics and Activity.*?<div style="display: flex; flex-direction: column; gap: 40px; padding-right: 40px; border-right: 1px solid var\(--sidebar-border\);">)([\s\S]*?)(?=<!-- RIGHT COLUMN: Main content flow)/;

const contentRegex = /(\s*<!-- RIGHT COLUMN: Main content flow.*?<div style="display: flex; flex-direction: column; gap: 30px; padding-left: 40px;">)([\s\S]*?)(?=<\/div>\s*<\/div>\s*<\/section>)/;

const statsMatch = html.match(statsRegex);
const contentMatch = html.match(contentRegex);

if(statsMatch && contentMatch) {
    html = html.replace(layoutRegex, '$11fr 340px$2');
    
    // We remove the old content
    html = html.replace(statsRegex, '');
    html = html.replace(contentRegex, '');

    // Now insert them in the new order
    // Courses goes first, Statistics second
    const newCoursesHtml = '\n                    <!-- LEFT COLUMN: Main content flow -->\n                    <div style="display: flex; flex-direction: column; gap: 30px; padding-right: 40px; border-right: 1px solid var(--sidebar-border);">' + contentMatch[2];
    const newStatsHtml = '\n                    <!-- RIGHT COLUMN: Statistics and Activity -->\n                    <div style="display: flex; flex-direction: column; gap: 40px; padding-left: 40px;">' + statsMatch[2];
    
    html = html.replace(/<div class="dashboard-layout".*?>/, match => match + newCoursesHtml + newStatsHtml);

    fs.writeFileSync('index.html', html);
    console.log('Successfully swapped layout');
} else {
    console.log('Failed to match');
}
