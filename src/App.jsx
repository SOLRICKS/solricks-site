import { useEffect, useRef, useState } from "react";
import GpuWidget, { GpuPowerChips } from "./GpuWidget";
import {
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signInWithGithub,
  signInWithEmail,
  createAccountWithEmail,
} from "./firebase";

const SPEC_DATA = {
  training: {
    kicker: "AI TRAINING",
    title: "GPU",
    description:
      "High-performance GPU infrastructure for AI training, fine-tuning, and production workloads.",
    image: "/upload/solricks-ai-compute.png",
    imageAlt: "Solricks AI compute infrastructure",
    compute: "PRO 5000 Blackwell",
    memory: "48GB",
    deployment: "On-prem",
    price: "6,285 €",
    plans: [
      {
        name: "Starter",
        price: "6,285 €",
        description:
          "Single workstation setup for AI training.",
        features: [
          "PRO 5000 Blackwell",
          "48GB",
          "On-prem deployment",
          "Basic setup guidance",
        ],
      },
      {
        name: "Pro",
        price: "13,821 €",
        description:
          "Higher-performance configuration for heavier AI workloads.",
        features: [
          "Tesla Ampere A100",
          "80GB",
          "On-prem deployment",
          "Priority support",
        ],
      },
      {
        name: "Enterprise",
        price: "36,239 €",
        description:
          "Scalable AI infrastructure for teams and production pipelines.",
        features: [
          "H200 NVL",
          "141GB",
          "Deployment planning",
          "Ongoing technical support",
        ],
      },
    ],
  },

  visual: {
    kicker: "VISUAL AI",
    title: "Pipeline",
    description:
      "Optimized systems for image, video and creative AI production.",
    image: "/upload/solricks-visual-pipeline.png",
    imageAlt: "Solricks visual AI workflow pipeline",
    compute: "48GB GPU",
    memory: "128GB",
    deployment: "Cloud-ready",
    price: "$4,99/hr",
    plans: [
      {
        name: "Creator",
        price: "$4,99/hr",
        description:
          "On-demand visual AI compute for image and video generation.",
        features: [
          "48GB GPU + 128GB RAM cloud access",
          "ComfyUI workflows",
          "Visual AI workloads",
          "Flexible usage",
        ],
      },
      {
        name: "Studio",
        price: "$9,99/hr",
        description:
          "Dedicated visual AI pipeline setup for production teams.",
        features: [
          "96GB GPU + 256GB RAM cloud access",
          "Custom Workflow design",
          "Model integration",
          "Team-ready setup",
        ],
      },
      {
        name: "Enterprise",
        price: "$19,99/hr",
        description:
          "Scalable visual AI infrastructure for advanced production pipelines.",
        features: [
          "192GB GPU + 384GB RAM cloud access",
          "Advanced automation",
          "On-Demand Custom Nodes",
          "Priority support",
        ],
      },
    ],
  },
};

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
      ? "http://127.0.0.1:8000"
      : "https://api.solricks.com"
  );

const DEFAULT_WORKFLOW_TITLE = "Generate Images";
const DEFAULT_VISUAL_AI_PREVIEW = "/images/visual-ai-default.png";
const MAX_WORKFLOW_FILE_SIZE = 20 * 1024 * 1024; // 20 MB


//Metrics
const TOTAL_COMPUTE_NODES = 24;

function shuffleArray(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createComputeNodes(gpuUsage = 0) {
  const safeUsage = clamp(Number(gpuUsage) || 0, 0, 100);
  const nodes = Array(TOTAL_COMPUTE_NODES).fill("");

  const activeTotal = Math.round((safeUsage / 100) * TOTAL_COMPUTE_NODES);

  const hotCount =
    safeUsage >= 85
      ? Math.max(1, Math.round(activeTotal * 0.18))
      : safeUsage >= 60
        ? 1
        : 0;

  const activeCount = Math.max(0, activeTotal - hotCount);

  const indices = shuffleArray([...Array(TOTAL_COMPUTE_NODES).keys()]);

  indices.slice(0, hotCount).forEach((index) => {
    nodes[index] = "is-hot";
  });

  indices.slice(hotCount, hotCount + activeCount).forEach((index) => {
    nodes[index] = "is-active";
  });

  return nodes;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}


function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeView, setActiveView] = useState("home");
  const [activeSpec, setActiveSpec] = useState(null);
  const [activePlanType, setActivePlanType] = useState("training");
  const [githubStars, setGithubStars] = useState(22);
  const [githubAvatars, setGithubAvatars] = useState([]);


    const [workflowProgressText, setWorkflowProgressText] = useState("");
	const [workflowProgressPercent, setWorkflowProgressPercent] = useState(0);
	const [workflowJobsProcessed, setWorkflowJobsProcessed] = useState(0);
	const [workflowOpen, setWorkflowOpen] = useState(false);
	const [workflowPrompt, setWorkflowPrompt] = useState("");

	const [workflowBotAnswer, setWorkflowBotAnswer] = useState("");
	const [workflowBotQuestion, setWorkflowBotQuestion] = useState(() =>
	  createWorkflowBotQuestion()
	);

	const workflowBotExpected = String(
	  workflowBotQuestion.a + workflowBotQuestion.b
	);

	function createWorkflowBotQuestion() {
	  return {
		a: Math.floor(Math.random() * 8) + 2,
		b: Math.floor(Math.random() * 8) + 2,
	  };
	}

	function refreshWorkflowBotQuestion() {
	  setWorkflowBotQuestion(createWorkflowBotQuestion());
	  setWorkflowBotAnswer("");
	}

	const [workflowStyle, setWorkflowStyle] = useState("Portrait");
	const [workflowResolution, setWorkflowResolution] = useState("1024x1024");
	const [enhancePrompt, setEnhancePrompt] = useState(false);
	const [seedMode, setSeedMode] = useState("Random");

	const [workflowLoading, setWorkflowLoading] = useState(false);
	const [workflowError, setWorkflowError] = useState("");
	const [workflowImage, setWorkflowImage] = useState("");
	const [savedWorkflow, setSavedWorkflow] = useState(false);

	const [uploadedWorkflowFile, setUploadedWorkflowFile] = useState(null);
	const [uploadedWorkflowJson, setUploadedWorkflowJson] = useState(null);
	const [uploadedWorkflowError, setUploadedWorkflowError] = useState("");

	const [workflowTitle, setWorkflowTitle] = useState(DEFAULT_WORKFLOW_TITLE);

	const [isLoggedIn, setIsLoggedIn] = useState(false);
	const [currentUser, setCurrentUser] = useState(null);
	const [authLoading, setAuthLoading] = useState(true);
	const [returnViewAfterLogin, setReturnViewAfterLogin] = useState("workflowHub");

	const [authEmail, setAuthEmail] = useState("");
	const [authPassword, setAuthPassword] = useState("");
	const [authMode, setAuthMode] = useState("login");
	const [authError, setAuthError] = useState("");
	const [emailAuthLoading, setEmailAuthLoading] = useState(false);

	const resolutionOptions = [
	  { label: "Square", value: "1024x1024" },
	  { label: "Portrait", value: "768x1344" },
	  { label: "Landscape", value: "1344x768" },
	  { label: "Wide", value: "1280x720" },
	  { label: "Vertical", value: "720x1280" },
	];

	const handleSaveWorkflowPreset = () => {
	const preset = {
	  prompt: workflowPrompt,
	  style: workflowStyle,
	  resolution: workflowResolution,
	  enhancePrompt,
	  seedMode,
	};

	  localStorage.setItem("solricks_visual_workflow_preset", JSON.stringify(preset));
	  setSavedWorkflow(true);

	  setTimeout(() => {
		setSavedWorkflow(false);
	  }, 1800);
	};

	function getViewHash(viewName) {
	  const hashMap = {
		home: "",
		about: "HowWeWork",
		store: "AICompute",
		plans: "plans",
		contact: "contact",
		workflowHub: "workflows",
		login: "login",
	  };

	  return hashMap[viewName] || viewName;
	}

	function scrollPageToTop(viewName) {
	  window.scrollTo({
		top: 0,
		left: 0,
		behavior: "auto",
	  });

	  document.documentElement.scrollTop = 0;
	  document.body.scrollTop = 0;

	  const scrollableViews = document.querySelectorAll(
		[
		  "main",
		  ".site-view",
		  ".store-page",
		  ".plans-section",
		  ".workflow-hub",
		  ".contact-section",
		  ".login-section",
		  ".about-section",
		  ".menu-panel",
		].join(", ")
	  );

	  scrollableViews.forEach((view) => {
		view.scrollTop = 0;
	  });

	  if (viewName) {
		const hash = getViewHash(viewName);

		if (hash) {
		  const activeViewElement =
			document.querySelector(`[data-page="${hash.toLowerCase()}"]`) ||
			document.querySelector(`#${hash}`) ||
			document.querySelector(".site-view.is-active");

		  if (activeViewElement) {
			activeViewElement.scrollTop = 0;
		  }
		}
	  }
	}

	function showView(viewName) {
	  setActiveView(viewName);
	  setMenuOpen(false);

	  const hash = getViewHash(viewName);

	  if (hash) {
		window.history.replaceState(null, "", `#${hash}`);
	  } else {
		window.history.replaceState(null, "", window.location.pathname);
	  }

	  requestAnimationFrame(() => {
		  requestAnimationFrame(() => {
			scrollPageToTop(viewName);
		  });
		});
	}

	  async function runVisualWorkflow() {
	  console.log("Run workflow clicked", workflowPrompt);

		const promptToSend = workflowPrompt.trim();
		if (!promptToSend) {
		  setWorkflowError("Please enter a prompt.");
		  return;
		}

		if (workflowBotAnswer.trim() !== workflowBotExpected) {
		  setWorkflowError(
			`Please complete the quick check: ${workflowBotQuestion.a} + ${workflowBotQuestion.b} = ?`
		  );
		  return;
		}

		setWorkflowLoading(true);
		setWorkflowError("");
		setWorkflowImage("");
		setWorkflowProgressText("Preparing generation...");
		setWorkflowProgressPercent(8);

		let progressTimer;

		try {
			progressTimer = setInterval(() => {
			  setWorkflowProgressPercent((current) => {
				let next = current;

				if (current < 35) {
				  next = current + 6;
				} else if (current < 70) {
				  next = current + 4;
				} else if (current < 92) {
				  next = current + 2;
				}

				next = Math.min(next, 92);

				if (next < 20) {
				  setWorkflowProgressText(`Sending prompt to Solricks AI backend... ${next}%`);
				} else if (next < 70) {
				  setWorkflowProgressText(`Rendering visual... ${next}%`);
				} else if (next < 92) {
				  setWorkflowProgressText(`Decoding and saving result... ${next}%`);
				} else {
				  setWorkflowProgressText(`Finalizing output... ${next}%`);
				}

				return next;
			  });
			}, 900);

		  const response = await fetch(`${API_BASE_URL}/api/workflows/visual-ai/run`, {
		  method: "POST",
		  headers: {
			"Content-Type": "application/json",
		  },
		body: JSON.stringify({
		  prompt: promptToSend,
		  style: workflowStyle,
		  resolution: workflowResolution,
		  enhancePrompt,
		  seedMode,
		}),
		});

		setWorkflowProgressText("Rendering visual...");

		const data = await response.json();

		if (response.status === 429) {
		  throw new Error("Too many generations. Please wait a few minutes and try again.");
		}

		if (!response.ok) {
		  throw new Error(data.error || "Workflow failed.");
		}

		setWorkflowProgressPercent(100);
		setWorkflowProgressText("Completed... 100%");
		setWorkflowImage(`${API_BASE_URL}${data.image_url}`);
		setWorkflowJobsProcessed((count) => count + 1);
		refreshWorkflowBotQuestion();
	  } catch (error) {
		setWorkflowError(error.message || "Something went wrong.");
		} finally {
		  if (progressTimer) {
			clearInterval(progressTimer);
		  }

		setWorkflowLoading(false);

		setTimeout(() => {
		  setWorkflowProgressText("");
		  setWorkflowProgressPercent(0);
		}, 1200);
		}
	}

	async function runUploadedWorkflow() {
	  if (!uploadedWorkflowJson) {
		setUploadedWorkflowError("Please upload a workflow first.");
		return;
	  }

	  const promptToSend = workflowPrompt.trim();

	  if (workflowBotAnswer.trim() !== workflowBotExpected) {
		setWorkflowError(
		  `Please complete the quick check: ${workflowBotQuestion.a} + ${workflowBotQuestion.b} = ?`
		);
		return;
	  }

	  setWorkflowLoading(true);
	  setWorkflowError("");
	  setWorkflowImage("");
	  setWorkflowProgressText("Preparing uploaded workflow...");
	  setWorkflowProgressPercent(8);

	  let progressTimer;

	  try {
		progressTimer = setInterval(() => {
		  setWorkflowProgressPercent((current) => {
			let next = current;

			if (current < 35) {
			  next = current + 6;
			} else if (current < 70) {
			  next = current + 4;
			} else if (current < 92) {
			  next = current + 2;
			}

			next = Math.min(next, 92);

			if (next < 20) {
			  setWorkflowProgressText(`Sending prompt to Solricks AI backend... ${next}%`);
			} else if (next < 70) {
			  setWorkflowProgressText(`Rendering visual... ${next}%`);
			} else if (next < 92) {
			  setWorkflowProgressText(`Decoding and saving result... ${next}%`);
			} else {
			  setWorkflowProgressText(`Finalizing output... ${next}%`);
			}

			return next;
		  });
		}, 900);

		console.log("Uploaded workflow file:", uploadedWorkflowFile?.name);
		console.log("Uploaded workflow exists:", Boolean(uploadedWorkflowJson));
		console.log("Uploaded workflow keys:", uploadedWorkflowJson ? Object.keys(uploadedWorkflowJson).slice(0, 10) : null);
		console.log("Prompt to send:", promptToSend);

		const response = await fetch(`${API_BASE_URL}/api/workflows/visual-ai/run`, {
		  method: "POST",
		  headers: {
			"Content-Type": "application/json",
		  },
		body: JSON.stringify({
		  prompt: promptToSend,
		  style: workflowStyle,
		  resolution: workflowResolution,
		  enhancePrompt,
		  seedMode,
		  workflow: uploadedWorkflowJson,
		}),
		});

		const data = await response.json();

		if (!response.ok) {
		  throw new Error(data.error || data.detail || "Uploaded workflow failed.");
		}

		setWorkflowProgressPercent(100);
		setWorkflowProgressText("Completed... 100%");
		setWorkflowImage(`${API_BASE_URL}${data.image_url}`);
		setWorkflowJobsProcessed((count) => count + 1);
		refreshWorkflowBotQuestion();
	  } catch (error) {
		setWorkflowError(error.message || "Something went wrong.");
	  } finally {
		if (progressTimer) {
		  clearInterval(progressTimer);
		}

		setWorkflowLoading(false);

		setTimeout(() => {
		  setWorkflowProgressText("");
		  setWorkflowProgressPercent(0);
		}, 1200);
	  }
	}

	async function handleWorkflowUpload(event) {
	  const file = event.target.files?.[0];

	  if (!file) return;

	  setUploadedWorkflowError("");

	  const isJsonExtension = file.name.toLowerCase().endsWith(".json");
	  const isJsonMime =
		  !file.type ||
		  file.type === "application/json" ||
		  file.type === "text/json" ||
		  file.type === "application/octet-stream";

	  if (!isJsonExtension || !isJsonMime) {
		event.target.value = "";
		setUploadedWorkflowFile(null);
		setUploadedWorkflowJson(null);
		setWorkflowTitle(DEFAULT_WORKFLOW_TITLE);
		setUploadedWorkflowError("Only .json workflow files are allowed.");
		return;
	  }

	  if (file.size > MAX_WORKFLOW_FILE_SIZE) {
		event.target.value = "";
		setUploadedWorkflowFile(null);
		setUploadedWorkflowJson(null);
		setWorkflowTitle(DEFAULT_WORKFLOW_TITLE);
		setUploadedWorkflowError("Workflow file must be smaller than 20 MB.");
		return;
	  }

	  try {
		const text = await file.text();

		if (new Blob([text]).size > MAX_WORKFLOW_FILE_SIZE) {
		  throw new Error("Workflow file is too large.");
		}

		const json = JSON.parse(text);

		if (!json || typeof json !== "object" || Array.isArray(json)) {
		  throw new Error("Invalid workflow JSON structure.");
		}

		const nodeCount = Object.keys(json).length;

		if (nodeCount === 0) {
		  throw new Error("Workflow is empty.");
		}

		if (nodeCount > 500) {
		  throw new Error("Workflow has too many nodes.");
		}

		setUploadedWorkflowFile(file);
		setUploadedWorkflowJson(json);
		setWorkflowTitle(getWorkflowTitle(file.name, json));
	  } catch (error) {
		console.error("Workflow JSON parse failed:", error);
		event.target.value = "";
		setUploadedWorkflowFile(null);
		setUploadedWorkflowJson(null);
		setWorkflowTitle(DEFAULT_WORKFLOW_TITLE);
		setUploadedWorkflowError("Could not read this workflow file.");
	  }
	}

	async function handleDownloadImage() {
	  if (!workflowImage) return;

	  try {
		const response = await fetch(workflowImage, {
		  mode: "cors",
		});

		if (!response.ok) {
		  throw new Error("Could not download image.");
		}

		const blob = await response.blob();
		const objectUrl = URL.createObjectURL(blob);

		const link = document.createElement("a");
		link.href = objectUrl;
		link.download = `solricks-ai-image-${Date.now()}.png`;

		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);

		setTimeout(() => {
		  URL.revokeObjectURL(objectUrl);
		}, 1000);
	  } catch (error) {
		console.error("Download failed:", error);
		window.open(workflowImage, "_blank", "noopener,noreferrer");
	  }
	}

	function openMenu() {
	  if (activeView === "plans") {
		showView("store");
		return;
	  }

	  if (activeView !== "home") {
		showView("home");
		return;
	  }

	  setMenuOpen(true);
	}

  function closeMenu() {
    setMenuOpen(false);
  }

  async function handleShare() {
    const shareUrl = window.location.origin;

    const shareData = {
      title: "Solricks | AI Systems",
      text: "AI systems, workflows, and GPU compute solutions by Solricks.",
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        alert("Solricks link copied to clipboard.");
      } else {
        window.prompt("Copy this link:", shareUrl);
      }
    } catch (error) {
      console.warn("Share cancelled or failed:", error);
    }
  }

  function openSpecModal(type) {
    setActiveSpec(type);
    setActivePlanType(type);
  }

  function closeSpecModal() {
    setActiveSpec(null);
  }

	function goToPlansView() {
	  if (activeSpec) {
		setActivePlanType(activeSpec);
	  }

	  setActiveSpec(null);
	  setMenuOpen(false);
	  showView("plans");
	}

	async function handleGoogleLogin() {
	  try {
		await signInWithGoogle();
		showView(returnViewAfterLogin || "workflowHub");
	  } catch (error) {
		console.error("Google sign-in failed:", error);
		alert(error.code || error.message || "Google sign-in failed.");
	  }
	}

  async function handleGithubLogin() {
	  try {
		await signInWithGithub();
		showView(returnViewAfterLogin || "workflowHub");
	  } catch (error) {
		console.error("GitHub sign-in failed:", error);
		alert("GitHub sign-in failed. Please try again.");
	  }
	}

	function handleMicrosoftLogin() {
	  return;
	}

	async function handleEmailAuth(event) {
	  event.preventDefault();

	  const email = authEmail.trim();
	  const password = authPassword.trim();

	  if (!email || !password) {
		setAuthError("Please enter your email and password.");
		return;
	  }

	  if (password.length < 6) {
		setAuthError("Password must be at least 6 characters.");
		return;
	  }

	  setEmailAuthLoading(true);
	  setAuthError("");

	  try {
		if (authMode === "signup") {
		  await createAccountWithEmail(email, password);
		} else {
		  await signInWithEmail(email, password);
		}

		setAuthEmail("");
		setAuthPassword("");
		showView(returnViewAfterLogin || "workflowHub");
	  } catch (error) {
		console.error("Email auth failed:", error);

		if (error.code === "auth/email-already-in-use") {
		  setAuthError("This email is already registered. Please sign in instead.");
		} else if (error.code === "auth/invalid-credential") {
		  setAuthError("Invalid email or password.");
		} else if (error.code === "auth/user-not-found") {
		  setAuthError("No account found with this email.");
		} else if (error.code === "auth/wrong-password") {
		  setAuthError("Wrong password.");
		} else if (error.code === "auth/weak-password") {
		  setAuthError("Password is too weak.");
		} else {
		  setAuthError("Email sign-in failed. Please try again.");
		}
	  } finally {
		setEmailAuthLoading(false);
	  }
	}

	useEffect(() => {
	  if (!workflowOpen) return;

	  refreshWorkflowBotQuestion();
	}, [workflowOpen]);

  useEffect(() => {
    async function loadGitHubSocialProof() {
      try {
        const repoResponse = await fetch(
          "https://api.github.com/repos/SOLRICKS/comfyui-solricks",
          {
            headers: {
              Accept: "application/vnd.github+json",
            },
          }
        );

        if (repoResponse.ok) {
          const repo = await repoResponse.json();
          setGithubStars(Number(repo.stargazers_count || 22));
        }
      } catch (error) {
        console.warn("Could not load GitHub stars:", error);
        setGithubStars(22);
      }

      try {
        const stargazersResponse = await fetch(
          "https://api.github.com/repos/SOLRICKS/comfyui-solricks/stargazers?per_page=3",
          {
            headers: {
              Accept: "application/vnd.github+json",
            },
          }
        );

        if (!stargazersResponse.ok) {
          console.warn("GitHub avatars request failed:", stargazersResponse.status);
          return;
        }

        const stargazers = await stargazersResponse.json();
        setGithubAvatars(stargazers.slice(0, 3));
      } catch (error) {
        console.warn("Could not load GitHub avatars:", error);
      }
    }

    loadGitHubSocialProof();
  }, []);

	useEffect(() => {
	  const hash = window.location.hash.toLowerCase();

	  if (hash === "#aicompute" || hash === "#store") {
		setActiveView("store");
	  } else if (hash === "#howwework" || hash === "#about") {
		setActiveView("about");
	  } else if (hash === "#plans") {
		setActiveView("plans");
	  } else if (hash === "#contact") {
		setActiveView("contact");
	  } else if (hash === "#workflows") {
		setActiveView("workflowHub");
	  } else if (hash === "#login") {
		setActiveView("login");
	  } else {
		setActiveView("home");
	  }
	}, []);

	useEffect(() => {
	  const unsubscribe = onAuthStateChanged(auth, (user) => {
		setCurrentUser(user);
		setIsLoggedIn(Boolean(user));
		setAuthLoading(false);
	  });

	  return () => unsubscribe();
	}, []);

	useEffect(() => {
	  function handleKeyDown(event) {
		if (event.key === "Escape") {
		  setActiveSpec(null);
		  setMenuOpen(false);

		  if (activeView !== "home") {
			showView("home");
		  }
		}
	  }

	  document.addEventListener("keydown", handleKeyDown);

	  return () => {
		document.removeEventListener("keydown", handleKeyDown);
	  };
	}, [activeView]);

  const isHome = activeView === "home";

  return (
    <div className="page">
      <div className="shell">
        <header className="topbar">
		<div className="topbar-left topbar-left-empty" aria-hidden="true"></div>

		<a
		  className="brand"
		  href="/"
		  title="Solricks"
		  aria-label="Solricks home"
		  onClick={(event) => {
			event.preventDefault();
			showView("home");
		  }}
		>
		  <img src="/upload/solricks-logo.png" alt="Solricks logo" />
		</a>

			<div className="topbar-right">
			  {isHome ? (
				<a
				  className="call-button"
				  href="https://cal.com/solricks"
				  target="_blank"
				  rel="noreferrer"
				  title="BOOK A CALL"
				  aria-label="BOOK A CALL"
				>
				  <span className="call-avatar-wrap call-icon-wrap" aria-hidden="true">
				    <i className="fa-regular fa-calendar-days"></i>
				  </span>
				  <span className="call-text">BOOK A CALL</span>
				  <span className="call-mobile-icon" aria-hidden="true">
					<i className="fa-solid fa-envelope"></i>
				  </span>
				</a>
			  ) : (
				<button
				  className="top-home-button"
				  type="button"
				  onClick={() => showView("home")}
				  aria-label="Back to home"
				  title="Back to home"
				>
				  <span>Home</span>
				  <i className="fa-solid fa-house"></i>
				</button>
			  )}

			  <button
				className="arrow-button share-button"
				type="button"
				aria-label="Share Solricks"
				title="Share Solricks"
				onClick={handleShare}
			  >
				<i className="fa-solid fa-share-nodes" aria-hidden="true"></i>
			  </button>
			</div>
        </header>

        <main>

			<MenuDrawer
					  menuOpen={activeView === "home"}
					  isHomePage={activeView === "home"}
					  closeMenu={closeMenu}
					  showView={showView}
					  isLoggedIn={isLoggedIn}
					  onRegister={() => {
						setAuthMode("signup");
						setReturnViewAfterLogin("workflowHub");
						closeMenu();
						showView("login");
					  }}
					  onGoogleLogin={() => {
						setAuthMode("login");
						setReturnViewAfterLogin("workflowHub");
						closeMenu();
						showView("login");
					  }}
					  onGithubLogin={() => {
						setAuthMode("login");
						setReturnViewAfterLogin("workflowHub");
						closeMenu();
						showView("login");
					  }}
					  onMicrosoftLogin={() => {
					    setAuthMode("login");
					    setReturnViewAfterLogin("workflowHub");
					    closeMenu();
					    showView("login");
					  }}
					/>
			{/* <HeroView
			  activeView={activeView}
			  githubStars={githubStars}
			  githubAvatars={githubAvatars}
			  showView={showView}
			/> */}

			<StoreView
			  activeView={activeView}
			  onOpenSpec={(type) => {
				if (!isLoggedIn) {
				  setActivePlanType(type);
				  setReturnViewAfterLogin("store");
				  showView("login");
				  return;
				}

				openSpecModal(type);
			  }}
			/>

          <AboutView activeView={activeView} />

			<PlansView
			  activeView={activeView}
			  planData={SPEC_DATA[activePlanType]}
			  onContact={() => {
				if (!isLoggedIn) {
				  setReturnViewAfterLogin("contact");
				  showView("login");
				  return;
				}

				showView("contact");
			  }}
			/>

          <ContactView activeView={activeView} />

			<LoginView
			  activeView={activeView}
			  authLoading={authLoading}
			  currentUser={currentUser}
			  onClose={() => showView(returnViewAfterLogin || "workflowHub")}
			  onGoogleLogin={handleGoogleLogin}
			  onGithubLogin={handleGithubLogin}
			  onMicrosoftLogin={handleMicrosoftLogin}
			  authEmail={authEmail}
			  setAuthEmail={setAuthEmail}
			  authPassword={authPassword}
			  setAuthPassword={setAuthPassword}
			  authMode={authMode}
			  setAuthMode={setAuthMode}
			  setAuthError={setAuthError}
			  authError={authError}
			  emailAuthLoading={emailAuthLoading}
			  onEmailAuth={handleEmailAuth}
			/>

			<WorkflowHubView
			  activeView={activeView}
			  workflowOpen={workflowOpen}
			  setWorkflowOpen={setWorkflowOpen}
			  workflowPrompt={workflowPrompt}
			  setWorkflowPrompt={setWorkflowPrompt}
			  workflowStyle={workflowStyle}
			  setWorkflowStyle={setWorkflowStyle}
			  workflowResolution={workflowResolution}
			  setWorkflowResolution={setWorkflowResolution}
			  resolutionOptions={resolutionOptions}
			  enhancePrompt={enhancePrompt}
			  setEnhancePrompt={setEnhancePrompt}
			  seedMode={seedMode}
			  setSeedMode={setSeedMode}
			  savedWorkflow={savedWorkflow}
			  handleSaveWorkflowPreset={handleSaveWorkflowPreset}
			  workflowLoading={workflowLoading}
			  workflowError={workflowError}
			  workflowImage={workflowImage}
			  runVisualWorkflow={runVisualWorkflow}
			  handleDownloadImage={handleDownloadImage}
			  workflowProgressText={workflowProgressText}
			  workflowProgressPercent={workflowProgressPercent}
			  workflowJobsProcessed={workflowJobsProcessed}
			  workflowBotQuestion={workflowBotQuestion}
			  refreshWorkflowBotQuestion={refreshWorkflowBotQuestion}
			  workflowBotAnswer={workflowBotAnswer}
			  setWorkflowBotAnswer={setWorkflowBotAnswer}
			  uploadedWorkflowFile={uploadedWorkflowFile}
			  uploadedWorkflowError={uploadedWorkflowError}
			  handleWorkflowUpload={handleWorkflowUpload}
			  uploadedWorkflowJson={uploadedWorkflowJson}
			  runUploadedWorkflow={runUploadedWorkflow}
			  workflowTitle={workflowTitle}
				isLoggedIn={isLoggedIn}
				onRequireLogin={() => {
				  setReturnViewAfterLogin("workflowHub");
				  showView("login");
				}}
				onOpenVisualPlans={() => {
				  setActivePlanType("visual");
				  showView("plans");
				}}
			/>
        </main>


        <SpecModal
          spec={activeSpec ? SPEC_DATA[activeSpec] : null}
          onClose={closeSpecModal}
          onSeePlans={goToPlansView}
        />

		{isHome && (
		  <div className="social-rail">
			<SocialDock />
			<div className="site-copyright">
			  © 2026 Solricks.
			</div>
		  </div>
		)}
      </div>
    </div>
  );
}

function cleanWorkflowLabel(value = "") {
  return value
    .replace(/\.[^/.]+$/, "")                // .json kaldır
    .replace(/[_-]+/g, " ")                  // _ ve - boşluk olsun
    .replace(/\b(v\d+(\.\d+)*)\b/gi, "")     // v5.1 gibi sürümleri kaldır
    .replace(/\s+/g, " ")
    .trim();
}

function getWorkflowTitle(fileName = "", workflowJson = null) {
  const rawTitle =
    workflowJson?.title ||
    workflowJson?.name ||
    workflowJson?.meta?.title ||
    workflowJson?.workflow?.name ||
    fileName;

  const cleaned = cleanWorkflowLabel(rawTitle);
  const lower = cleaned.toLowerCase();

	if (
	  lower === "visual ai workflow" ||
	  lower.includes("visual ai workflow")
	) {
	  return "Generate Images";
	}

	if (
	  lower.includes("music video") ||
	  lower.includes("video creator")
	) {
	  return "Create Music Videos";
	}

  if (
    lower.includes("t2v") ||
    lower.includes("i2v") ||
    lower.includes("video")
  ) {
    return "Generate Videos";
  }

  if (
    lower.includes("enhance") ||
    lower.includes("upscale") ||
    lower.includes("restore")
  ) {
    return "Enhance Media";
  }

  if (
    lower.includes("image") ||
    lower.includes("portrait") ||
    lower.includes("photo") ||
    lower.includes("flux")
  ) {
    return "Generate Images";
  }

  return cleaned || DEFAULT_WORKFLOW_TITLE;
}

function HeroView({ activeView, githubStars, githubAvatars, showView }) {
  return (
    <section
      className={`hero-frame site-view ${activeView === "home" ? "is-active" : ""}`}
      id="home"
      data-page="home"
    >
      <video className="hero-video" autoPlay muted loop playsInline>
        <source src="/upload/hero-bg.mp4" type="video/mp4" />
      </video>

      <div className="hero-overlay" aria-hidden="true"></div>

      <div className="hero-robot" aria-hidden="true">
        <img className="robot-img" src="/upload/solricks-hero-visual.png" alt="" aria-hidden="true" />
      </div>

<div className="hero-main">
  <div className="headline-wrap">
    <div className="brand-story">
      <span className="brand-story-line">
        SOLUTION BRICKS FOR AI-POWERED SYSTEMS.
      </span>
    </div>

    <h1 className="headline" aria-label="Build Your AI">
      <span className="headline-line">BUILD</span>
      <span className="headline-line offset">YOUR</span>
      <span className="sr-only">AI</span>
    </h1>
  </div>

  <aside className="ai-side" aria-hidden="true">
    <div className="ai-label">AI</div>
  </aside>
</div>

      <div className="hero-copy">
        <div className="client-row">
          <div className="avatars" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <span className="avatar" key={index}>
                {githubAvatars[index]?.avatar_url ? (
                  <img src={githubAvatars[index].avatar_url} alt="" aria-hidden="true" />
                ) : null}
              </span>
            ))}

            <span className="avatar-more">+{githubStars}</span>
          </div>

          <div>
            <div className="stars">★★★★★</div>
            <div className="happy">Ready-to-Deploy</div>
          </div>
        </div>

        <h2>
          We help businesses adopt AI, automate operations, and{" "}
          <span>build high-quality AI systems.</span>
        </h2>

		<a
		  className="journey-button"
		  href="#workflows"
		  aria-label="Open Solricks Workflow Hub"
		  onClick={(event) => {
			event.preventDefault();
			showView("workflowHub");
		  }}
		>
		  <span className="journey-text-wrap">
			<span className="roll-line roll-line-top">Build With Solricks</span>
			<span className="roll-line roll-line-bottom" aria-hidden="true">
			  Open Workflow Hub
			</span>
		  </span>
		  <i>↗</i>
		</a>
      </div>
    </section>
  );
}

function StoreView({ activeView, onOpenSpec }) {
  return (
    <section
      className={`store-page site-view ${activeView === "store" ? "is-active" : ""}`}
      id="store"
      data-page="store"
    >
      <div className="store-bg-glow" aria-hidden="true"></div>

      <div className="store-page-shell">
        <div className="store-hero">
          <div className="store-intro">
            <div className="store-kicker">
              <span className="store-dot"></span>
              <span>ENTERPRISE AI INFRASTRUCTURE</span>
            </div>

            <h1>AI COMPUTE</h1>

            <p>
              Technical compute infrastructure for AI training, inference,
              visual pipelines, and scalable enterprise workloads.
            </p>
          </div>

          <div className="store-feature-row" aria-label="Store features">
            <div className="store-feature">
              <i className="fa-solid fa-shield-halved"></i>
              <strong>Enterprise Grade</strong>
              <span>Built for 24/7 workloads</span>
            </div>

            <div className="store-feature">
              <i className="fa-solid fa-microchip"></i>
              <strong>In Stock & Ready</strong>
              <span>Fast global delivery</span>
            </div>

            <div className="store-feature">
              <i className="fa-solid fa-headset"></i>
              <strong>Expert Support</strong>
              <span>From deployment to scale</span>
            </div>

            <div className="store-feature">
              <i className="fa-solid fa-lock"></i>
              <strong>Secure & Trusted</strong>
              <span>Enterprise-grade security</span>
            </div>
          </div>
        </div>

        <div className="store-grid store-grid-large">
          <article className="store-card store-solution-card training-card">
            <div className="store-card-visual" aria-hidden="true">
              <i className="fa-solid fa-server"></i>
            </div>

            <div className="store-card-content">
              <span className="store-badge">AI TRAINING</span>

              <h2>Training Systems</h2>

              <p>
                High-performance infrastructure for model training, fine-tuning,
                and large-scale AI workloads.
              </p>

              <div className="store-meta">
                <span><i className="fa-solid fa-microchip"></i> Multi-GPU systems</span>
                <span><i className="fa-solid fa-database"></i> High-memory compute</span>
                <span><i className="fa-solid fa-network-wired"></i> Scalable clusters</span>
              </div>

              <button
                className="store-spec-button"
                type="button"
                onClick={() => onOpenSpec("training")}
              >
                <span>Request specs</span>
                <i>↗</i>
              </button>
            </div>
          </article>

          <article className="store-card store-solution-card visual-card">
            <div className="store-card-visual" aria-hidden="true">
              <i className="fa-solid fa-diagram-project"></i>
            </div>

            <div className="store-card-content">
              <span className="store-badge">VISUAL AI</span>

              <h2>Visual AI Pipelines</h2>

              <p>
                Optimized systems for image, video, 3D, and creative AI
                production workflows.
              </p>

              <div className="store-meta">
                <span><i className="fa-solid fa-film"></i> Video generation</span>
                <span><i className="fa-solid fa-wand-magic-sparkles"></i> Creative automation</span>
                <span><i className="fa-solid fa-code-branch"></i> Workflow design</span>
              </div>

              <button
                className="store-spec-button"
                type="button"
                onClick={() => onOpenSpec("visual")}
              >
                <span>Request specs</span>
                <i>↗</i>
              </button>
            </div>
          </article>
        </div>

        <div className="store-bottom">
          <div>
            <i className="fa-solid fa-box-open"></i>
            <strong>In Stock & Ready</strong>
            <span>Fast global delivery</span>
          </div>

          <div>
            <i className="fa-solid fa-shield-halved"></i>
            <strong>Trusted by Enterprises</strong>
            <span>Secure procurement & compliance</span>
          </div>

          <div>
            <i className="fa-solid fa-clock"></i>
            <strong>Expert Support</strong>
            <span>From deployment to scale</span>
          </div>

          <div>
            <i className="fa-solid fa-users-gear"></i>
            <strong>Scalable Solutions</strong>
            <span>From single GPU to full clusters</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function AboutView({ activeView }) {
  return (
    <section
      className={`about-section site-view ${activeView === "about" ? "is-active" : ""}`}
      id="about"
      data-page="about"
    >
      <div className="about-shell">
        <div className="about-kicker">
          <span></span>
          <strong>HOW WE WORK</strong>
          <span></span>
        </div>

        <h2 className="about-title">
          BUILD AI SYSTEMS.
        </h2>

        <div className="about-grid">
          <article className="about-card about-card-large dark-card">
            <div className="about-card-content">
              <h3>AI COMPUTE SYSTEMS</h3>
              <p>
                We help teams build reliable AI infrastructure for training, inference, workflow automation, and production deployment.
              </p>

              <ul className="about-list">
                <li>Workstation GPUs</li>
                <li>AI Server Systems</li>
                <li>On-Prem Deployment</li>
              </ul>
            </div>

            <img
              className="about-robot-img"
              src="/upload/servh200comp.png"
              alt="Solricks AI Server Compute"
            />

            <div className="about-card-footer">
              <span>© 2026 SOLRICKS</span>
              <i className="fa-solid fa-bars"></i>
            </div>
          </article>

          <div className="about-center-stack">
			<article className="about-card light-card about-team-card">
			  <div className="build-system-visual" aria-hidden="true">
				<div className="build-system-line"></div>

				<div className="build-step">
				  <span>01</span>
				  <strong>Plan</strong>
				</div>

				<div className="build-step">
				  <span>02</span>
				  <strong>Build</strong>
				</div>

				<div className="build-step">
				  <span>03</span>
				  <strong>Deploy</strong>
				</div>
			  </div>

			  <div className="about-team-copy">
				<div className="mini-brand">

				</div>

				<h3>AI BUILD PARTNER</h3>

				<p>
				  We turn AI ideas into deployable systems, from workflow design to infrastructure and launch.
				</p>
			  </div>
			</article>

            <div className="about-small-row">
             <article className="about-card metric-card">
			  <div>
			  <div className="about-mini-icon">
				<i className="fa-solid fa-screwdriver-wrench"></i>
			  </div>
				<h3>AI TOOLS</h3>
			  </div>
			  <p>Custom nodes, workflows, and AI automation tools.</p>
			</article>

              <article className="about-card safe-card">
			  <div className="about-mini-icon">
				<i className="fa-solid fa-play"></i>
			  </div>
                <h3>RUN ISOLATED</h3>
				<p>
				  Launch AI workflows in secure per-user container sessions.
				</p>
              </article>
            </div>
          </div>

          <div className="about-right-stack">
            <article className="about-card dark-card growth-card">
              <h3>READY TO SCALE</h3>
              <p>
                Start with an isolated workflow, then scale into reliable AI pipelines as your needs grow.
              </p>
			<div className="scale-line-visual" aria-hidden="true">
			  <div className="scale-point scale-point-a">
				<span className="scale-dot"></span>
				<small>Single workflow</small>
			  </div>

			  <div className="scale-point scale-point-b">
				<span className="scale-dot"></span>
				<small>Team pipeline</small>
			  </div>

			  <div className="scale-point scale-point-c">
				<span className="scale-dot"></span>
				<small>Production system</small>
			  </div>
			</div>

            </article>

            <article className="about-card support-card">
              <div className="support-visual">
                <div className="human-hand"></div>
              </div>

              <div className="support-copy">
			   <div className="about-mini-icon support-mini-icon">
				  <i className="fa-solid fa-comment-dots"></i>
				</div>
                <h3>ONGOING SUPPORT</h3>
                <p>
                  Deployment support, monitoring, testing, and post-launch refinement.
                </p>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}

function PlansView({ activeView, planData, onContact }) {
  if (!planData) return null;

  return (
    <section
      className={`plans-section site-view ${activeView === "plans" ? "is-active" : ""}`}
      id="plans"
      data-page="plans"
    >
      <div className="plans-bg" aria-hidden="true"></div>

      <div className="plans-shell">
        <div className="plans-header">
          <span className="plans-kicker">{planData.kicker}</span>

          <h1>
            {planData.title} Plans
          </h1>

          <p>{planData.description}</p>
        </div>

        <div className="plans-grid">
          {planData.plans.map((plan) => (
            <article className="plan-card" key={plan.name}>
              <div className="plan-card-top">
                <span>{plan.name}</span>
                <strong>{plan.price}</strong>
              </div>

              <p>{plan.description}</p>

              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <i className="fa-solid fa-check"></i>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

			<button type="button" onClick={onContact}>
			  <span>Request Plan</span>
			  <i>↗</i>
			</button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ContactView({ activeView }) {

  const MESSAGE_MIN_LENGTH = 20;
  const MESSAGE_MAX_LENGTH = 1200;

  const [contactStatus, setContactStatus] = useState("");
  const [contactError, setContactError] = useState("");
  const [contactSending, setContactSending] = useState(false);

	const [contactBotQuestion, setContactBotQuestion] = useState(() =>
	  createContactBotQuestion()
	);
	const [contactBotAnswer, setContactBotAnswer] = useState("");

	const contactBotExpected = String(
	  contactBotQuestion.a + contactBotQuestion.b
	);

	function createContactBotQuestion() {
	  return {
		a: Math.floor(Math.random() * 8) + 2,
		b: Math.floor(Math.random() * 8) + 2,
	  };
	}

	function refreshContactBotQuestion() {
	  setContactBotQuestion(createContactBotQuestion());
	  setContactBotAnswer("");
	}

	function makePlainTextContactMessage(value) {
	  return value
		.replace(/https?:\/\//gi, (match) =>
		  match.toLowerCase().startsWith("https") ? "https[:]//" : "http[:]//"
		)
		.replace(/\bwww\./gi, "www[.]")
		.replace(/\bmailto:/gi, "mailto[:]")
		.replace(/\btel:/gi, "tel[:]")
		.replace(/\bjavascript:/gi, "javascript[:]")
		.replace(/\bdata:/gi, "data[:]")
		.replace(/</g, "＜")
		.replace(/>/g, "＞")
		.replace(/\[/g, "［")
		.replace(/\]/g, "］")
		.replace(/\(/g, "（")
		.replace(/\)/g, "）");
	}

async function handleContactSubmit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  const email = form.elements.email.value.trim();
  const message = form.elements.message.value.trim();
  const plainTextMessage = makePlainTextContactMessage(message);

  if (!name || !email) {
    setContactError("Please enter your name and email.");
    setContactStatus("");
    return;
  }

  if (!message) {
	  setContactError("Please enter your message.");
	  setContactStatus("");
	  return;
	}

	if (message.length < MESSAGE_MIN_LENGTH) {
	  setContactError(`Message must be at least ${MESSAGE_MIN_LENGTH} characters.`);
	  setContactStatus("");
	  return;
	}

	if (message.length > MESSAGE_MAX_LENGTH) {
	  setContactError(`Message must be no more than ${MESSAGE_MAX_LENGTH} characters.`);
	  setContactStatus("");
	  return;
	}

  if (contactBotAnswer.trim() !== contactBotExpected) {
	  setContactError(
		`Please complete the quick check: ${contactBotQuestion.a} + ${contactBotQuestion.b} = ?`
	  );
	  setContactStatus("");
	  return;
	}

  setContactSending(true);
  setContactError("");
  setContactStatus("");

  try {
    const response = await fetch(`${API_BASE_URL}/api/contact`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
		body: JSON.stringify({
		  name,
		  email,
		  message: plainTextMessage,
		}),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Message could not be sent.");
    }

    form.reset();
	refreshContactBotQuestion();
    setContactStatus("Message sent. We will get back to you soon.");
  } catch (error) {
    setContactError(error.message || "Message could not be sent.");
  } finally {
    setContactSending(false);
  }
}

  return (
    <section
      className={`contact-section site-view ${activeView === "contact" ? "is-active" : ""}`}
      id="contact"
      data-page="contact"
    >
      <div className="contact-bg" aria-hidden="true"></div>

      <div className="contact-shell">
        <div className="contact-copy">
          <span className="contact-kicker">START YOUR AI PROJECT</span>

          <h1>
		  BUILD AI<br />
		  THAT WORKS
		</h1>

          <div className="contact-connect">
            <span>WE CAN HELP WITH</span>

            <ul>
				<li>Custom workflow design</li>
				<li>Private GPU infrastructure</li>
				<li>Private cloud workflow access</li>
				<li>ComfyUI systems & workflow tools</li>
				<li>Automation and deployment support</li>
            </ul>
          </div>

		<div className="contact-location-inline">
		  <span>Istanbul, TR · Remote-first</span>
		</div>

        </div>

        <form
          className="contact-form"
          onSubmit={handleContactSubmit}
          autoComplete="on"
        >
          <h2>START YOUR PROJECT</h2>

          <label>
            <span>Name*</span>
            <input type="text" name="name" placeholder="Enter your name" required />
          </label>

          <label>
            <span>Email*</span>
            <input type="email" name="email" placeholder="Enter your email" required />
          </label>

         <label>
		  <span>Message*</span>
		  <textarea
			name="message"
			placeholder="Tell us about your project"
			required
			minLength={MESSAGE_MIN_LENGTH}
			maxLength={MESSAGE_MAX_LENGTH}
			spellCheck="true"
			autoCorrect="on"
			autoCapitalize="sentences"
		  ></textarea>
		</label>

		  <label className="contact-security-check">
		  <span>
			Human check {contactBotQuestion.a} + {contactBotQuestion.b} = ?
		  </span>

		  <input
			type="text"
			inputMode="numeric"
			value={contactBotAnswer}
			onChange={(event) => setContactBotAnswer(event.target.value)}
			placeholder="Answer"
			required
		  />
		</label>

		<button type="submit" className="contact-submit" disabled={contactSending}>
		  <span>{contactSending ? "Sending..." : "Send Message"}</span>
		  <i>↗</i>
		</button>

		{contactStatus && (
		  <p className="contact-success-message">{contactStatus}</p>
		)}

		{contactError && (
		  <p className="contact-error-message">{contactError}</p>
		)}

        </form>

		<div className="contact-bottom-note">
		  <strong>We help teams move from idea to working AI systems.</strong>
		</div>

      </div>
    </section>
  );
}

function LoginView({
  activeView,
  onGoogleLogin,
  onGithubLogin,
  onMicrosoftLogin,
  onClose,
  authLoading,
  currentUser,
  authEmail,
  setAuthEmail,
  authPassword,
  setAuthPassword,
  authMode,
  setAuthMode,
  authError,
  setAuthError,
  emailAuthLoading,
  onEmailAuth,
}) {
  return (
    <section
      className={`login-section site-view ${
        activeView === "login" ? "is-active" : ""
      }`}
      id="login"
      data-page="login"
    >
      <div className="login-bg" aria-hidden="true"></div>

      <div className="login-shell">
        <div className="login-card">
		<button
			  className="login-close-button"
			  type="button"
			  onClick={onClose}
			  aria-label="Close login"
			>
			  ×
			</button>
          <span className="login-kicker">SOLRICKS ACCOUNT</span>

          <h1>Sign in.</h1>

          <p>
            Private workflows and GPU tools.
          </p>

		  <form className="email-login-form" onSubmit={onEmailAuth}>
		  <label>
			<span>Email</span>
			<input
			  type="email"
			  value={authEmail}
			  onChange={(event) => setAuthEmail(event.target.value)}
			  placeholder="Email address"
			  autoComplete="email"
			  required
			/>
		  </label>

		  <label>
			<span>Password</span>
			<input
			  type="password"
			  value={authPassword}
			  onChange={(event) => setAuthPassword(event.target.value)}
			  placeholder="Password"
			  autoComplete={authMode === "signup" ? "new-password" : "current-password"}
			  required
			/>
		  </label>

		  {authError && (
			<div className="email-login-error">
			  {authError}
			</div>
		  )}

		  <button
			className="email-login-submit"
			type="submit"
			disabled={authLoading || emailAuthLoading}
		  >
			{emailAuthLoading
			  ? "Please wait..."
			  : authMode === "signup"
				? "Create Account"
				: "Sign in with Email"}
		  </button>

		  <button
		  className="email-login-switch"
		  type="button"
		  onClick={() => {
			setAuthError("");
			setAuthMode(authMode === "signup" ? "login" : "signup");
		  }}
		>
		  {authMode === "signup"
			? "Already have an account? Sign in"
			: "New here? Create an account"}
		</button>
		</form>

		<div className="login-divider">
		  <span>or continue with</span>
		</div>

		<button
		  className="google-login-button"
		  type="button"
		  onClick={onGoogleLogin}
		  disabled={authLoading}
		>
		  <span className="google-mark">G</span>
		  <span>
			{authLoading ? "Checking account..." : "Continue with Google"}
		  </span>
		</button>

		<button
		  className="github-login-button"
		  type="button"
		  onClick={onGithubLogin}
		  disabled={authLoading}
		>
		  <i className="fa-brands fa-github"></i>
		  <span>Continue with GitHub</span>
		</button>

		<button
		  className="microsoft-login-button"
		  type="button"
		  onClick={onMicrosoftLogin}
		  disabled={authLoading}
		>
		  <span className="microsoft-mark" aria-hidden="true">
			<span></span>
			<span></span>
			<span></span>
			<span></span>
		  </span>
		  <span>Continue with Microsoft</span>
		</button>

          <small>
		  Sign in to access private workflows and Solricks AI tools.
          </small>
        </div>
      </div>
    </section>
  );
}

function MenuDrawer({
  menuOpen,
  isHomePage = false,
  closeMenu,
  showView,
  isLoggedIn,
  onRegister,
  onGoogleLogin,
  onGithubLogin,
  onMicrosoftLogin,
}) {
  const [gpuUsage, setGpuUsage] = useState(0);
  const [processingNow, setProcessingNow] = useState(false);
  const [computeNodes, setComputeNodes] = useState(() => createComputeNodes(0));

  const [computeMetrics, setComputeMetrics] = useState({
    utilization: { value: 0, target: 0 },
    latency: { value: 3.2, target: 3.2 },
    inference: { value: 12.0, target: 12.0 },
  });

  useEffect(() => {
  let isMounted = true;

	async function loadGpuStatus() {
	  try {
		const startedAt = performance.now();
		const response = await fetch(`${API_BASE_URL}/api/gpu-status`);
		const endedAt = performance.now();

		if (!response.ok) {
		  throw new Error("GPU status request failed.");
		}

		const data = await response.json();

		if (!isMounted) return;

		const nextGpuUsage = clamp(Number(data.gpuUsage) || 0, 0, 100);
		const nextLatency = +(endedAt - startedAt).toFixed(1);
		const nextThroughput = Number(data.throughput) || 0;

		setGpuUsage(nextGpuUsage);
		setProcessingNow(Boolean(data.processingNow));
		setComputeNodes(createComputeNodes(nextGpuUsage));

		setComputeMetrics((prev) => ({
		  utilization: {
			...prev.utilization,
			target: +nextGpuUsage.toFixed(1),
		  },
		  latency: {
			...prev.latency,
			target: nextLatency,
		  },
		  inference: {
			...prev.inference,
			target: +nextThroughput.toFixed(1),
		  },
		}));
	  } catch (error) {
		console.warn("GPU status unavailable:", error);
	  }
	}

  loadGpuStatus();

  const statusInterval = window.setInterval(loadGpuStatus, 5000);

  return () => {
    isMounted = false;
    window.clearInterval(statusInterval);
  };
}, []);

  useEffect(() => {
    const animationInterval = window.setInterval(() => {
      setComputeMetrics((prev) => ({
        utilization: {
          ...prev.utilization,
          value: +(
            prev.utilization.value +
            (prev.utilization.target - prev.utilization.value) * 0.14
          ).toFixed(1),
        },
        latency: {
          ...prev.latency,
          value: +(
            prev.latency.value +
            (prev.latency.target - prev.latency.value) * 0.10
          ).toFixed(1),
        },
        inference: {
          ...prev.inference,
          value: +(
            prev.inference.value +
            (prev.inference.target - prev.inference.value) * 0.12
          ).toFixed(1),
        },
      }));
    }, 90);

    return () => window.clearInterval(animationInterval);
  }, []);

  const utilizationBar = clamp(computeMetrics.utilization.value, 0, 100);

  const latencyBar = clamp(
    100 - ((computeMetrics.latency.value - 2.4) / 1.8) * 100,
    20,
    100
  );

  const inferenceBar = clamp(
    (computeMetrics.inference.value / 14) * 100,
    20,
    100
  );

  return (
	<div
	  className={`menu-drawer ${menuOpen ? "is-open" : ""} ${
		isHomePage ? "is-home-page" : ""
	  }`}
	  id="menuDrawer"
	  aria-hidden={!menuOpen}
	>
      {!isHomePage && (
		  <div className="menu-backdrop" onClick={closeMenu}></div>
		)}

      <div className="menu-panel">
        <div className="menu-shell">
			<div className="menu-left-col">
			{!isHomePage && (
			  <div className="menu-toolbar">
				<button className="menu-close" type="button" onClick={closeMenu}>
				  <span>×</span>
				  <span>CLOSE</span>
				</button>
			  </div>
			)}

			  <nav className="menu-nav" aria-label="Main menu">
				<a
				  href="#HowWeWork"
				  onClick={(event) => {
					event.preventDefault();
					showView("about");
				  }}
				>
				  HOW WE WORK
				</a>

				<a
				  href="#workflows"
				  onClick={(event) => {
					event.preventDefault();
					showView("workflowHub");
				  }}
				>
				  WORKFLOWS
				</a>

				<a
				  href="#login"
				  onClick={(event) => {
					event.preventDefault();
					showView("login");
				  }}
				>
				  LoRA MODELS
				</a>

				<a
				  href="#AICompute"
				  onClick={(event) => {
					event.preventDefault();
					showView("store");
				  }}
				>
				  AI COMPUTE
				</a>

				<a
				  href="#contact"
				  onClick={(event) => {
					event.preventDefault();
					showView("contact");
				  }}
				>
				  CONTACT
				</a>
			  </nav>

			<div className="menu-left-login">
				  <div className="menu-auth-area">
					<span className="menu-left-login-label">PRIVATE ACCESS</span>

					<div className="menu-auth-buttons">
					  <button
						className="menu-left-register-button"
						type="button"
						onClick={onRegister}
					  >
						<i className="fa-solid fa-user-plus"></i>
						<span>Register with Email</span>
					  </button>

					  <button
						className="menu-left-google-button"
						type="button"
						onClick={onGoogleLogin}
					  >
						<span className="google-mark">G</span>
						<span>Google</span>
					  </button>

					  <button
						className="menu-left-microsoft-button"
						type="button"
						onClick={onMicrosoftLogin}
					  >
						<span className="microsoft-mark microsoft-mark-small" aria-hidden="true">
						  <span></span>
						  <span></span>
						  <span></span>
						  <span></span>
						</span>
						<span>Microsoft</span>
					  </button>

					  <button
						className="menu-left-github-button"
						type="button"
						onClick={onGithubLogin}
					  >
						<i className="fa-brands fa-github"></i>
						<span>GitHub</span>
					  </button>
					</div>
				  </div>

				  <div className="menu-access-visual" aria-hidden="true">
					<div className="gpu-widget-slot">
					  <GpuWidget />
					</div>
				  </div>
				</div>

			</div>
			
			<div className="menu-right-col">
			  <div className="menu-copy">
				  <div className="menu-mini-meta">
				  
				  </div>
				  
				  <h3>AI SYSTEMS BUILT FOR REAL WORK</h3>
				  
				  <p
					  style={{
						display: "flex",
						alignItems: "flex-start",
						gap: "12px",
					  }}
					>
					  <span
						aria-hidden="true"
						style={{
						  display: "block",
						  width: "32px",
						  height: "1px",
						  marginTop: "12px",
						  background: "#8b9dff",
						  flexShrink: 0,
						}}
					  />
					  
					  <span>
						Custom AI LoRA models, GPU infrastructure, and automation pipelines for modern productions.
					  </span>
					</p>
					
				  <div className="menu-compute-visual" aria-hidden="true">
				  <GpuPowerChips />
					<div className="menu-compute-grid">
					  {computeNodes.map((state, index) => (
						<span
						  key={index}
						  className={`menu-compute-node ${state}`}
						></span>
					  ))}
					</div>
					
					<div className="menu-compute-legend">
					  <span><i className="dot-hot"></i>Rendering</span>
					  <span><i className="dot-active"></i>Queued</span>
					  <span><i className="dot-idle"></i>Available</span>
					</div>
					
					<div className="menu-compute-metrics">
					  <div>
						<strong>{computeMetrics.utilization.value.toFixed(1)}%</strong>
						<span>GPU LOAD</span>
						<div className="menu-compute-progress">
						  <div
							className="menu-compute-progress-fill"
							style={{ width: `${utilizationBar}%` }}
						  ></div>
						</div>
					  </div>
					  
					  <div>
						<strong>{computeMetrics.latency.value.toFixed(1)}ms</strong>
						<span>API Response</span>
						<div className="menu-compute-progress">
						  <div
							className="menu-compute-progress-fill"
							style={{ width: `${latencyBar}%` }}
						  ></div>
						</div>
					  </div>
					  
					<div>
					<strong>
					  {gpuUsage >= 45 || processingNow ? "Processing" : "Idle"}
					</strong>
					<span>System Status</span>
					<div className="menu-compute-progress">
					  <div
						className="menu-compute-progress-fill"
						style={{
						  width: `${gpuUsage >= 45 || processingNow ? 78 : 20}%`,
						}}
					  ></div>
					</div>
					</div>
					</div>
				  </div>
				</div>
				
            <div className="menu-footer">
              <div className="menu-info-block">
			    <span className="menu-info-label">Our Approach</span>
			    <p className="menu-info-text">Design. Build. Deploy.</p>
			    <span className="menu-info-sub">
				  From prototype to working AI systems.
			    </span>
			  </div>
			  
              <div className="menu-info-block">
			    <span className="menu-info-label">Let's Collaborate</span>
			    <a className="menu-info-link" href="mailto:hello@solricks.com">
				  hello@solricks.com
			    </a>
			    <span className="menu-info-sub">
				  New projects, partnerships and technical inquiries.
			    </span>
			  </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SpecModal({ spec, onClose, onSeePlans }) {
  if (!spec) return null;

  return (
    <div className="spec-modal is-open" id="specModal" aria-hidden="false">
      <div className="spec-modal-backdrop" onClick={onClose}></div>

      <div
        className="spec-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="specModalTitle"
      >
        <button
          className="spec-modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close specs"
        >
          ×
        </button>

        <div className="spec-modal-image">
          <img src={spec.image} alt={spec.imageAlt} aria-hidden="true" />
        </div>

        <div className="spec-modal-content">
          <span className="spec-modal-kicker">{spec.kicker}</span>

          <h2 id="specModalTitle">{spec.title}</h2>

          <p>{spec.description}</p>

          <div className="spec-modal-grid">
            <div>
              <span>Compute</span>
              <strong>{spec.compute}</strong>
            </div>

            <div>
              <span>Memory</span>
              <strong>{spec.memory}</strong>
            </div>

            <div>
              <span>Deployment</span>
              <strong>{spec.deployment}</strong>
            </div>

            <div>
              <span>Starting price</span>
              <strong>{spec.price}</strong>
            </div>
          </div>

          <div className="spec-modal-actions">
			<button
			  className="spec-modal-contact-button"
			  type="button"
			  onClick={onSeePlans}
			>
			  <span>See Plans</span>
			  <i>↗</i>
			</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SocialDock() {
  return (
    <div className="social-dock" aria-label="Social links">
      <a
        className="social-link social-github"
        target="_blank"
        rel="noreferrer"
        href="https://github.com/SOLRICKS"
        aria-label="Github"
        title="Solricks Github"
      >
        <i className="fa-brands fa-github"></i>
      </a>

		<a
		  className="social-link social-huggingface"
		  target="_blank"
		  rel="noreferrer"
		  href="https://huggingface.co/SOLRICKS"
		  aria-label="Hugging Face"
		  title="Solricks Hugging Face"
		>
		  <span className="huggingface-mark" aria-hidden="true">🤗</span>
		</a>

      <a
        className="social-link social-civitai"
        target="_blank"
        rel="noreferrer"
        href="https://civitai.com/user/Solricks"
        aria-label="Civitai"
        title="Solricks Civitai"
      >
        <i className="fa-solid fa-robot"></i>
      </a>

	<a
	  className="social-link social-linkedin"
	  href="https://www.linkedin.com/company/solricks"
	  target="_blank"
	  rel="noopener noreferrer"
	  aria-label="LinkedIn"
	  title="Solricks LinkedIn"
	>
	  <i className="fa-brands fa-linkedin-in"></i>
	</a>

	<a
	  className="social-link social-email"
	  href="mailto:hello@solricks.com"
	  aria-label="Email"
	  title="Email Solricks"
	>
	  <i className="fa-regular fa-envelope"></i>
	</a>

    </div>
  );
}

function WorkflowHubView({
  activeView,
  workflowOpen,
  setWorkflowOpen,
  workflowPrompt,
  setWorkflowPrompt,
  workflowStyle,
  setWorkflowStyle,
  workflowResolution,
  setWorkflowResolution,
  resolutionOptions,
  enhancePrompt,
  setEnhancePrompt,
  seedMode,
  setSeedMode,
  savedWorkflow,
  handleSaveWorkflowPreset,
  workflowLoading,
  workflowError,
  workflowImage,
  runVisualWorkflow,
  handleDownloadImage,
  workflowProgressText,
  workflowProgressPercent,
  workflowJobsProcessed,
  workflowBotQuestion,
  refreshWorkflowBotQuestion,
  workflowBotAnswer,
  setWorkflowBotAnswer,
  workflowTitle,
  isLoggedIn,
  onRequireLogin,
  onOpenVisualPlans,
  uploadedWorkflowFile,
  uploadedWorkflowError,
  handleWorkflowUpload,
  uploadedWorkflowJson,
  runUploadedWorkflow,
}) {

  const resultRef = useRef(null);
  const [imageZoomOpen, setImageZoomOpen] = useState(false);
  const [comfyPanelOpen, setComfyPanelOpen] = useState(false);
  const comfyFrameRef = useRef(null);

  const [showWorkflowStatus, setShowWorkflowStatus] = useState(false);

	function openComfyFullscreen() {
	  const panel =
		comfyFrameRef.current?.closest(".comfy-panel-window") ||
		comfyFrameRef.current;

	  if (document.fullscreenElement) {
		document.exitFullscreen?.();
		return;
	  }

	  if (panel?.requestFullscreen) {
		panel.requestFullscreen().catch(() => {
		  window.open(COMFYUI_EMBED_URL, "_blank", "noopener,noreferrer");
		});

		return;
	  }

	  window.open(COMFYUI_EMBED_URL, "_blank", "noopener,noreferrer");
	}
  const workflowSentToComfyRef = useRef(false);

	useEffect(() => {
	  if (!workflowLoading) return;

	  setShowWorkflowStatus(true);

	  return () => {
		setShowWorkflowStatus(false);
	  };
	}, [workflowLoading]);

	useEffect(() => {
	  if (!workflowImage) return;

	  setShowWorkflowStatus(false);
	}, [workflowImage]);


const workflows = [
  {
    title: "Run ComfyUI",
    description:
      "Launch a private ComfyUI workspace for image, video, and custom node-based AI workflows.",
    tag: "comfyui",
    extra: "+6",
    status: "Private",
    time: "",
    active: true,
    isLive: true,
	requiresLogin: true,
    action: "comfyui",
  },
  {
    title: "Generate Images",
    description:
      "Create images from your prompts, then adjust the style, resolution, and enhancement settings.",
    tag: "generate",
    extra: "+1",
    status: "Ready",
    time: "live",
    active: true,
    isLive: true,
	requiresLogin: false,
	action: "generate-images",
  },
  {
    title: "Generate Videos",
    description:
      "Create and extend videos from your prompts with simple controls for motion, style, length, resolution, and generation settings.",
    tag: "generate",
    extra: "+2",
    status: "Private",
    time: "",
    active: true,
    isLive: true,
	requiresLogin: true,
	action: "plans",
  },
  {
    title: "AI Video Editing",
    description:
      "Trim, cut, and merge footage into finished videos using AI-powered smart pacing, clip assembly, and automated editing.",
    tag: "editing",
    extra: "+2",
    status: "Private",
    time: "",
    active: true,
    isLive: true,
    requiresLogin: true,
    action: "plans",
  },
  {
    title: "Multilingual Voice Cloning",
    description:
      "VoxCPM2 with 48 kHz, reference-based voice cloning. 30 languages ​​including Turkish, native CUDA inference and isolated UV working environment within the project.",
    tag: "pipeline",
    extra: "+1",
    status: "Private",
    time: "",
    active: true,
    isLive: true,
	requiresLogin: true,
	action: "plans",
  },
  {
    title: "Solricks Upscaler",
    description:
      "Learned latent 2x resolution upscaling paired with a video refinement LoRA. Preserves source FPS and audio with GPU-backed detail recovery.",
    tag: "upscale",
    extra: "+2",
    status: "Private",
    time: "",
    active: true,
    isLive: true,
    requiresLogin: true,
    action: "plans",
  },
  {
    title: "Test AI Compute",
    description:
      "Test GPU-backed workflow performance before scaling your AI infrastructure.",
    tag: "compute",
    extra: "+2",
    status: "Private",
    time: "",
    active: true,
    isLive: true,
	requiresLogin: true,
	action: "plans",
  },
  {
    title: "Multi-Model LoRA Training",
    description:
      "Custom LoRA training and fine-tuning across AI models, with optimized GPU workflows and deployment support.",
    tag: "training",
    extra: "+4",
    status: "Private",
    time: "",
    active: true,
    isLive: true,
	requiresLogin: true,
	action: "plans",
  },
];

const COMFYUI_BASE_URL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
    ? "http://localhost:8188"
    : "https://comfy.solricks.com";

const COMFYUI_EMBED_URL = `${COMFYUI_BASE_URL}?solricks_embed=1&solricks_default=1&v=zimage-8step-20261108`;

const COMFYUI_ORIGIN = new URL(COMFYUI_BASE_URL).origin;

useEffect(() => {
  async function handleComfyMessage(event) {
	console.log("[Solricks parent message]", event.origin, event.data);
    if (event.origin !== COMFYUI_ORIGIN) return;

    if (event.data?.type === "solricks-comfy-job-done") {
      try {
        await fetch(`${API_BASE_URL}/api/comfyui/job-completed`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        });
      } catch (error) {
        console.warn("Could not update ComfyUI job counter:", error);
      }

      return;
    }

    if (event.data?.type !== "solricks-comfy-ready") return;

    if (workflowSentToComfyRef.current) {
      console.log("Workflow already sent to ComfyUI, skipping.");
      return;
    }

    workflowSentToComfyRef.current = true;


    try {
      const response = await fetch("/workflows/visual_ai_workflow.json?v=zimage-8step-20261108", { cache: "no-store" });

      if (!response.ok) {
        throw new Error("Could not load visual_ai_workflow.json");
      }

      const workflow = await response.json();

      comfyFrameRef.current?.contentWindow?.postMessage(
        {
          type: "solricks-load-workflow",
          workflow,
        },
        COMFYUI_ORIGIN
      );
    } catch (error) {
      console.error("Failed to send workflow to ComfyUI:", error);
      workflowSentToComfyRef.current = false;
    }
  }

  window.addEventListener("message", handleComfyMessage);

  return () => {
    window.removeEventListener("message", handleComfyMessage);
  };
}, [COMFYUI_ORIGIN]);

function handleWorkflowCardOpen(workflow) {
  // Run ComfyUI kartı her zaman login sayfasına yönlensin.
  if (workflow.action === "comfyui") {
    onRequireLogin();
    return;
  }

  if (workflow.requiresLogin && !isLoggedIn) {
    onRequireLogin();
    return;
  }

  if (workflow.action === "generate-images") {
    setWorkflowOpen(true);
    return;
  }

  if (workflow.action === "plans") {
    onOpenVisualPlans();
    return;
  }

  onOpenVisualPlans();
}

  return (
    <section
      className={`workflow-hub site-view ${
        activeView === "workflowHub" ? "is-active" : ""
      }`}
    >
      <div className="workflow-hub-shell">
        <div className="workflow-hub-header">
          <span className="workflow-kicker">SOLRICKS WORKFLOW HUB</span>

          <h1>Run AI workflows.</h1>

          <p>
            Generate images, create videos, enhance visuals, and access GPU-backed AI tools.
          </p>

          <div className="workflow-hub-statement">
            <strong>
              AI tools should fit real production needs.
            </strong>

            <p>
              We build custom workflows for visual production, automation, and GPU-powered systems. Each workflow can be adapted to your project, data, and deployment goals.
            </p>
          </div>
        </div>

        <div className="workflow-grid">
          {workflows.map((workflow, index) => (
				<article
				  className={`workflow-card ${
					workflow.isLive ? "is-launchable" : "is-muted"
				  }`}
				  key={workflow.title}
				  role="button"
				  tabIndex={0}
				  onClick={() => handleWorkflowCardOpen(workflow)}
				  onKeyDown={(event) => {
					if (event.key === "Enter" || event.key === " ") {
					  event.preventDefault();
					  handleWorkflowCardOpen(workflow);
					}
				  }}
				>
			<div className="workflow-card-top">
			  <span className="workflow-card-type">
				  <span
					className={`workflow-card-dot ${
					  workflow.isLive ? "is-live" : "is-private"
					}`}
					aria-label={workflow.isLive ? "Live" : "Private"}
				  ></span>
				</span>

			  <span className="workflow-status">{workflow.status}</span>
			</div>

              <h2>{workflow.title}</h2>

              <p>{workflow.description}</p>

				<div className="workflow-card-footer">
				  <div className="workflow-tags">
					<span>{workflow.tag}</span>
					<strong>{workflow.extra}</strong>
				  </div>

<div
  className={`workflow-time ${
    workflow.status === "Private" ? "is-private" : "is-live"
  }`}
>
  {workflow.status === "Private" ? (
    <>
      <i className="fa-solid fa-lock"></i>
      <span>private access</span>
    </>
  ) : (
    <>
      <i className="fa-regular fa-clock"></i>
      <span>live</span>
    </>
  )}
</div>
				</div>
            </article>
          ))}
        </div>

		<div
		  className={`comfy-panel-modal ${comfyPanelOpen ? "is-open" : "is-hidden"}`}
		  role="dialog"
		  aria-modal="true"
		  aria-hidden={!comfyPanelOpen}
		>
		  <div
			className="comfy-panel-backdrop"
			aria-hidden="true"
		  ></div>

		  <div
			className="comfy-panel-window"
			onClick={(event) => event.stopPropagation()}
		  >
			<div className="comfy-panel-header">
			  <div>
				<span>PRIVATE COMFYUI WORKSPACE</span>
				<strong>ComfyUI</strong>
			  </div>

			  <div className="comfy-panel-actions">
				<button
				  type="button"
				  className="comfy-panel-fullscreen"
				  onClick={openComfyFullscreen}
				  aria-label="Open ComfyUI fullscreen"
				  title="Fullscreen"
				>
				  ⛶
				</button>

				<button
				  type="button"
				  className="comfy-panel-close"
				  onClick={() => setComfyPanelOpen(false)}
				  aria-label="Close ComfyUI panel"
				  title="Close"
				>
				  ×
				</button>
			  </div>
			</div>

			{comfyPanelOpen && (
			  <iframe
				ref={comfyFrameRef}
				className="comfy-panel-frame"
				src={COMFYUI_EMBED_URL}
				title="ComfyUI Workspace"
				allowFullScreen
			  />
			)}
		  </div>
		</div>

        {workflowOpen && (
          <div className="workflow-run-modal" role="dialog" aria-modal="true">
            <div
			  className="workflow-run-backdrop"
			  aria-hidden="true"
			></div>

            <div
			  className="workflow-run-panel"
			  onClick={(event) => event.stopPropagation()}
			>
              <button
                type="button"
                className="workflow-run-close"
                onClick={() => setWorkflowOpen(false)}
                aria-label="Close workflow"
              >
                ×
              </button>

			<div className="workflow-run-copy">
			  <div className="workflow-top-actions">
				<div className="workflow-live-stack">
				  <span className="workflow-demo-kicker">
					<span></span>
					{showWorkflowStatus ? "PROCESSING" : "LIVE"}
				  </span>
				</div>

				<div className="generation-model-badge">
				  <span>Generation Model</span>
				  <strong>Krea 2 Turbo</strong>
				</div>
				</div>

                <h2>{workflowTitle}</h2>

                <p>
                  Create AI images from prompts with adjustable style, resolution, and enhancement controls.
                </p>

				<label className="workflow-field workflow-field-wide">
				  <span>Prompt</span>
					<textarea
					  className="workflow-demo-input"
					  placeholder="Describe the scene, subject, and visual style..."
					  value={workflowPrompt}
					  onChange={(event) => setWorkflowPrompt(event.target.value)}
					  spellCheck="false"
					  autoCorrect="off"
					  autoCapitalize="off"
					/>
				</label>

				<div className="workflow-form-grid">
				  <label className="workflow-field">
					<span>Style</span>
					<select
					  value={workflowStyle}
					  onChange={(event) => setWorkflowStyle(event.target.value)}
					>
					<option>Portrait</option>
					<option>Cinematic</option>
					<option>Realistic</option>
					<option>Product</option>
					<option>Anime</option>
					</select>
				  </label>

				  <label className="workflow-field">
					<span>Resolution</span>
					<select
					  value={workflowResolution}
					  onChange={(event) => setWorkflowResolution(event.target.value)}
					>
					  {resolutionOptions.map((option) => (
						<option key={option.value} value={option.value}>
						  {option.label} — {option.value}
						</option>
					  ))}
					</select>
				  </label>
				</div>

				<div className="workflow-preview-card">
				  <button
					type="button"
					className="workflow-option-card"
					onClick={() => setEnhancePrompt((value) => !value)}
				  >
					<span>ENHANCE PROMPT</span>
					<strong>{enhancePrompt ? "ON" : "OFF"}</strong>
				  </button>

				  <button
					type="button"
					className="workflow-option-card"
					onClick={() =>
					  setSeedMode((value) => (value === "Random" ? "Fixed" : "Random"))
					}
				  >
					<span>SEED</span>
					<strong>{seedMode}</strong>
				  </button>
				</div>

				<div className="workflow-captcha-box">
				  <span>Human check</span>

				  <div className="workflow-captcha-row">
					<div className="workflow-captcha-question">
					  {workflowBotQuestion.a} + {workflowBotQuestion.b} = ?
					</div>

					<input
					  className="workflow-captcha-input"
					  type="text"
					  inputMode="numeric"
					  placeholder="Answer"
					  value={workflowBotAnswer}
					  onChange={(event) => setWorkflowBotAnswer(event.target.value)}
					/>
				  </div>
				</div>

				<div className="workflow-action-row">
				  <button
					type="button"
					className="workflow-demo-run"
					onClick={runVisualWorkflow}
					disabled={workflowLoading}
				  >
					{workflowLoading ? "Generating..." : "Generate"}
				  </button>

				  <button
					type="button"
					className="workflow-secondary-button"
					onClick={handleSaveWorkflowPreset}
				  >
					{savedWorkflow ? "Saved ✓" : "Save Preset"}
				  </button>

				  <button
					type="button"
					className="workflow-secondary-button"
					onClick={handleDownloadImage}
					disabled={!workflowImage}
				  >
					Download
				  </button>
				</div>

				{workflowError && (
				  <div className="workflow-demo-error">{workflowError}</div>
				)}
              </div>

				<div className="workflow-run-preview" ref={resultRef}>
				  {workflowImage ? (
					<img
					  src={workflowImage}
					  alt="Generated workflow result"
					  className="workflow-result-image"
					  onClick={() => setImageZoomOpen(true)}
					/>
				  ) : (
					<div className="workflow-demo-placeholder">
					  <i className="fa-solid fa-wand-magic-sparkles"></i>
					  <strong>Result Preview</strong>

					  {workflowLoading && workflowProgressText ? (
						<div className="workflow-progress-box">
						  <span className="workflow-progress-dot"></span>
						  <strong>{workflowProgressText}</strong>
						</div>
					  ) : (
						<span>Your result will appear here.</span>
					  )}
					</div>
				  )}
				</div>
            </div>

			{imageZoomOpen && workflowImage && (
			  <div
				className="workflow-image-zoom"
				onClick={() => setImageZoomOpen(false)}
			  >
				<div
				  className="workflow-image-zoom-frame"
				  onClick={(event) => event.stopPropagation()}
				>
				<img
				  src={workflowImage}
				  alt="Generated large preview"
				/>

				  <button
					type="button"
					className="workflow-image-zoom-close"
					onClick={() => setImageZoomOpen(false)}
					aria-label="Close image preview"
				  >
					×
				  </button>
				</div>
			  </div>
			)}
          </div>
        )}
	</div>
    </section>
  );
}

export default App;