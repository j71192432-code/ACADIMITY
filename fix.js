const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf8');

const rightColRegex = /(\s*<!-- RIGHT COLUMN: Statistics and Activity -->[\s\S]*?)(?=<\/div>\s*<\/div>\s*<\/section>\s*<!-- 3\. Courses Section -->)/;
const match = html.match(rightColRegex);

if (match) {
    const rightCol = match[1];
    // Remove it from the schedule section
    html = html.replace(rightColRegex, '');
    
    // The schedule section is now missing its closing tags because we removed them in the previous script by accident or we just need to make sure they are there.
    // Wait, let's look at the regex we used above. We stopped before `</div></div></section>`.
    // Actually, in the current file, after the schedule table `</div>`, we have the RIGHT COLUMN, and then `</div></div></section>`.
    // So the `</div></div></section>` that closes RIGHT COLUMN is currently serving as the closure for schedule card and section!
    // Wait, RIGHT COLUMN is just `<div ...> ... </div>`. It only needs one `</div>` to close itself.
    // So `</div></div></section>` at the end of schedule section is:
    // 1. `</div>` for RIGHT COLUMN
    // 2. `</div>` for card
    // 3. `</section>` for section-schedule
    
    // We just need to remove the RIGHT COLUMN string and its own `</div>` from there, and put it back into section-home.
    // Wait, the RIGHT COLUMN block ends with:
    // `                            </div>`
    // `                        </div>` (Activity widget)
    // `                    </div>` (RIGHT COLUMN)
    
    // Let's just do precise string replacement.
}

const lines = html.split('\n');
let rightColLines = [];
let extractStart = -1;
let extractEnd = -1;

for(let i = 0; i < lines.length; i++) {
    if (lines[i].includes('<!-- RIGHT COLUMN: Statistics and Activity -->')) {
        extractStart = i;
    }
    if (extractStart !== -1 && i > extractStart && lines[i].includes('<!-- 3. Courses Section -->')) {
        // The right col ends before the `</div></div></section>` of the schedule section.
        // Actually, looking at lines 455-457:
        // 455:                     </div>
        // 456:                 </div>
        // 457:             </section>
        // Line 455 is the end of RIGHT COLUMN.
        extractEnd = i - 4; 
        break;
    }
}

if(extractStart !== -1 && extractEnd !== -1) {
    rightColLines = lines.slice(extractStart, extractEnd + 1);
    
    // Remove these lines from array
    lines.splice(extractStart, extractEnd - extractStart + 1);
    
    // Now find where to insert it: inside section-home, right before `</div>` and `</section>`
    let insertIdx = -1;
    for(let i = 0; i < extractStart; i++) {
        if (lines[i].includes('<!-- 2. Schedule Section -->')) {
            // The section-home ends just before this.
            // Let's look up to find `</section>` and `</div>`
            insertIdx = i - 3;
            break;
        }
    }
    
    if (insertIdx !== -1) {
        // Insert rightColLines at insertIdx
        lines.splice(insertIdx, 0, ...rightColLines);
        fs.writeFileSync('index.html', lines.join('\n'));
        console.log('Fixed successfully');
    } else {
        console.log('Could not find insert index');
    }
} else {
    console.log('Could not find extract indices', extractStart, extractEnd);
}
