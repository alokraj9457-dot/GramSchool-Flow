/**
 * GramSchool Flow - n8n Workflow Tester
 * Executes sandboxed validation of the n8n Javascript filter nodes against mock DB tables.
 */

const fs = require('fs');
const path = require('path');

// 1. Mock DB Records representing the MERN backend tables
const mockTeachers = [
  { _id: "t-101", name: "Ramesh Kumar", phone: "+919876543210", preferredLanguage: "hi" },
  { _id: "t-102", name: "Anjali Patil", phone: "+919876543211", preferredLanguage: "mr" },
  { _id: "t-103", name: "Sarah John", phone: "+919876543212", preferredLanguage: "en" },
  { _id: "t-104", name: "Vijay Singh", phone: "+919876543213", preferredLanguage: "hi" }
];

const mockLessons = [
  { _id: "l-001", teacherId: "t-101", status: "completed", subject: "Math", date: "2026-07-15" },
  { _id: "l-002", teacherId: "t-101", status: "completed", subject: "Science", date: "2026-07-16" }, // Missing feedback
  { _id: "l-003", teacherId: "t-101", status: "completed", subject: "Hindi", date: "2026-07-17" },   // Missing feedback
  
  { _id: "l-004", teacherId: "t-102", status: "completed", subject: "Science", date: "2026-07-15" }, // Missing feedback
  
  { _id: "l-005", teacherId: "t-103", status: "completed", subject: "English", date: "2026-07-15" }, 
  { _id: "l-006", teacherId: "t-103", status: "pending", subject: "Math", date: "2026-07-16" },     // Pending (no feedback required)
  
  { _id: "l-007", teacherId: "t-104", status: "completed", subject: "Math", date: "2026-07-15" }    // Completed and has feedback
];

const mockFeedbacks = [
  { _id: "f-501", lessonId: "l-001", comment: "Completed addition worksheet.", date: "2026-07-15" },
  { _id: "f-502", lessonId: "l-005", comment: "Read aloud section completed.", date: "2026-07-15" },
  { _id: "f-503", lessonId: "l-007", comment: "Algebra intro done.", date: "2026-07-15" }
];

/**
 * Executes a simulated n8n execution environment for the JavaScript filter code
 */
function runWorkflowTest() {
  console.log("=== GramSchool Flow: n8n Workflow Test Runner ===\n");
  
  // Load Workflow JSON
  const workflowPath = path.join(__dirname, 'feedback_reminder_workflow.json');
  if (!fs.existsSync(workflowPath)) {
    console.error("❌ Error: feedback_reminder_workflow.json file not found.");
    process.exit(1);
  }
  
  const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
  const filterNode = workflow.nodes.find(n => n.name === "Filter & Deduplicate");
  
  if (!filterNode || !filterNode.parameters || !filterNode.parameters.jsCode) {
    console.error("❌ Error: Filter & Deduplicate node or jsCode not found in JSON.");
    process.exit(1);
  }
  
  const jsCode = filterNode.parameters.jsCode;
  
  // Construct mocks matching n8n's $items("Node Name") syntax
  const itemsMock = (nodeName) => {
    if (nodeName === "Get Completed Lessons") return mockLessons.map(json => ({ json }));
    if (nodeName === "Get Feedback Submissions") return mockFeedbacks.map(json => ({ json }));
    if (nodeName === "Get Teachers") return mockTeachers.map(json => ({ json }));
    return [];
  };

  console.log("Loading mock inputs...");
  console.log(`- Completed Lessons: ${mockLessons.length}`);
  console.log(`- Feedbacks Submitted: ${mockFeedbacks.length}`);
  console.log(`- Teachers Registered: ${mockTeachers.length}\n`);

  console.log("Executing sandboxed Filter & Deduplicate logic...");
  
  try {
    // Run the extraction in local node environment using mock binding
    const testFunction = new Function('$items', jsCode);
    const results = testFunction(itemsMock);
    
    console.log("✅ Execution Succeeded!");
    console.log(`Generated ${results.length} reminder payloads:\n`);
    
    // Assert results
    results.forEach((res, i) => {
      const data = res.json;
      console.log(`[Payload ${i + 1}]`);
      console.log(`- Target: ${data.teacherName} (${data.phoneNumber})`);
      console.log(`- Language: ${data.language}`);
      console.log(`- Missing Log Count: ${data.missingCount}`);
      console.log(`- Formatted SMS: "${data.messageText}"`);
      console.log("-".repeat(40));
    });

    // Verification Checks
    console.log("\nRunning Assertions:");
    
    // Check 1: Ramesh (t-101) has 2 missing completed lessons (l-002, l-003) -> count should be 2, lang='hi'
    const ramesh = results.find(r => r.json.teacherId === "t-101");
    if (ramesh && ramesh.json.missingCount === 2 && ramesh.json.language === "hi") {
      console.log("  ✓ Check 1 Passed: Ramesh correctly filtered with 2 missing lessons in Hindi.");
    } else {
      console.error("  ❌ Check 1 Failed: Ramesh filtration mismatch.");
    }
    
    // Check 2: Anjali (t-102) has 1 missing lesson (l-004) -> count should be 1, lang='mr'
    const anjali = results.find(r => r.json.teacherId === "t-102");
    if (anjali && anjali.json.missingCount === 1 && anjali.json.language === "mr") {
      console.log("  ✓ Check 2 Passed: Anjali correctly filtered with 1 missing lesson in Marathi.");
    } else {
      console.error("  ❌ Check 2 Failed: Anjali filtration mismatch.");
    }
    
    // Check 3: Sarah (t-103) has 0 missing lessons (l-005 has feedback, l-006 is pending) -> should NOT exist in output
    const sarah = results.find(r => r.json.teacherId === "t-103");
    if (!sarah) {
      console.log("  ✓ Check 3 Passed: Sarah John correctly excluded (all feedback complete).");
    } else {
      console.error("  ❌ Check 3 Failed: Sarah was incorrectly included in output.");
    }

    // Check 4: Vijay (t-104) has 0 missing lessons (l-007 has feedback) -> should NOT exist in output
    const vijay = results.find(r => r.json.teacherId === "t-104");
    if (!vijay) {
      console.log("  ✓ Check 4 Passed: Vijay Singh correctly excluded (all feedback complete).");
    } else {
      console.error("  ❌ Check 4 Failed: Vijay was incorrectly included in output.");
    }
    
    console.log("\n=== Test Run Finished successfully ===");
  } catch (err) {
    console.error("❌ Code execution error:", err);
  }
}

// Run test
runWorkflowTest();
