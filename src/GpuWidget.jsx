import { useState, useEffect } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
      ? "http://127.0.0.1:8000"
      : "https://api.solricks.com"
  );

	const COUNTER_PROGRESS_SCALE = 1000;
	const GPU_ACTIVE_THRESHOLD = 35;

export function GpuPowerChips() {
  return (
    <div style={styles.powerWrap}>
      <div style={styles.chips}>
        <Chip lavender>Dedicated Inference</Chip>
        <Chip>Private GPUs</Chip>
      </div>
    </div>
  );
}

export default function GpuWidget() {
  const [count, setCount] = useState(0);
  const [processingNow, setProcessingNow] = useState(false);
  const [gpuUsage, setGpuUsage] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadJobCounter() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/gpu-status`);

        if (!response.ok) {
          throw new Error("Job counter request failed.");
        }

        const data = await response.json();

        if (!isMounted) return;

        const nextGpuUsage = Number(data.gpuUsage) || 0;

		setCount(Number(data.jobsProcessedToday) || 0);
		setGpuUsage(nextGpuUsage);
		setProcessingNow(Boolean(data.processingNow) || nextGpuUsage >= GPU_ACTIVE_THRESHOLD);

      } catch (error) {
        console.warn("Job counter unavailable:", error);
      }
    }

    loadJobCounter();

    const interval = setInterval(loadJobCounter, 1000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div style={styles.widget}>
      <span style={styles.label}>Jobs processed</span>

      <div style={styles.counterRow}>
        <span style={styles.counterNumber}>{count.toLocaleString("en-US")}</span>
        <span style={styles.counterSuffix}>jobs</span>
      </div>

		<div style={styles.pulseRow}>
		  <PulseDot active={processingNow} />
		  <span
			style={{
			  ...styles.pulseText,
			  ...(processingNow ? styles.pulseTextActive : styles.pulseTextIdle),
			}}
		  >
			{processingNow ? "Processing now" : "System idle"}
		  </span>
		</div>

      <ProgressBar
		  count={count}
		  target={COUNTER_PROGRESS_SCALE}
		  active={processingNow || gpuUsage >= GPU_ACTIVE_THRESHOLD}
		/>
    </div>
  );
}

function Chip({ children, green, lavender }) {
  return (
    <div
      style={{
        ...styles.chip,
        ...(green ? styles.chipGreen : {}),
        ...(lavender ? styles.chipLavender : {}),
      }}
    >
      <div
        style={{
          ...styles.chipDot,
          ...(green ? styles.chipDotGreen : {}),
          ...(lavender ? styles.chipDotLavender : {}),
        }}
      />
      {children}
    </div>
  );
}

function PulseDot({ active }) {
  const [bright, setBright] = useState(true);

  useEffect(() => {
    if (!active) return;

    const t = setInterval(() => setBright((p) => !p), 900);
    return () => clearInterval(t);
  }, [active]);

  return (
    <div
      style={{
        ...styles.pulseDot,
        background: active ? "#78dcb4" : "rgba(255,255,255,0.22)",
        opacity: active ? (bright ? 1 : 0.25) : 0.55,
        boxShadow:
          active && bright
            ? "0 0 8px rgba(120,220,180,0.7)"
            : "none",
        transition: "opacity 0.6s ease, box-shadow 0.6s ease",
      }}
    />
  );
}

function ProgressBar({ count, target = 1000, active }) {
  const rawWidth = Math.min((count / target) * 100, 100);

  const width =
    count > 0
      ? Math.max(rawWidth, active ? 14 : 8)
      : 0;

  return (
    <div style={styles.progressTrack}>
      <div
        style={{
          ...styles.progressFill,
          ...(active ? styles.progressFillActive : styles.progressFillIdle),
          width: `${width}%`,
          transition: "width 0.6s ease, background 0.4s ease, opacity 0.4s ease",
        }}
      />
    </div>
  );
}

const styles = {
	powerWrap: {
	  display: "flex",
	  alignItems: "center",
	  justifyContent: "flex-end",
	  gap: 14,
	  marginBottom: 12,
	},

  widget: {
    display: "flex",
    flexDirection: "column",
    gap: 9,
    width: "100%",
  },

  label: {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: "0.14em",
    color: "#8B9DFF",
    textTransform: "uppercase",
  },

	chips: {
	  display: "flex",
	  flexWrap: "wrap",
	  gap: 6,
	  justifyContent: "flex-end",
	  marginLeft: "auto",
	},

  chip: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    padding: "4px 9px",
    border: "1px solid rgba(79,140,255,0.2)",
    borderRadius: 0,
    background: "rgba(79,140,255,0.05)",
    fontSize: 10,
    letterSpacing: "0.06em",
    color: "#7090c0",
    whiteSpace: "nowrap",
	fontWeight:"900",
  },

  chipGreen: {
    borderColor: "rgba(120,220,180,0.25)",
    background: "rgba(120,220,180,0.06)",
    color: "#78c8a0",
  },

  chipLavender: {
    color: "#AAB8FF",
    borderColor: "rgba(170, 184, 255, 0.45)",
    background: "rgba(139, 157, 255, 0.10)",
  },

  chipDotLavender: {
    background: "#AAB8FF",
  },

  chipDot: {
    width: 5,
    height: 5,
    borderRadius: "50%",
    background: "rgba(79,140,255,0.6)",
    flexShrink: 0,
  },

  chipDotGreen: {
    background: "rgba(120,220,180,0.8)",
  },

  counterRow: {
    display: "flex",
    alignItems: "baseline",
    gap: 8,
  },

  counterNumber: {
    fontSize: 30,
    fontWeight: 700,
    color: "#EAEAF3",
    fontVariantNumeric: "tabular-nums",
    fontFamily: "Courier New",
  },

  counterSuffix: {
    fontSize: 12,
    color: "#8B9DFF",
    letterSpacing: "0.06em",
  },

  pulseRow: {
    display: "flex",
    alignItems: "center",
    gap: 6,
  },

  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: "50%",
    background: "#78dcb4",
    flexShrink: 0,
  },

  pulseText: {
    fontSize: 11,
    color: "#78dcb4",
    letterSpacing: "0.06em",
  },

	pulseTextActive: {
	  color: "#78dcb4",
	},

	pulseTextIdle: {
	  color: "rgba(255,255,255,0.38)",
	},

	progressFillActive: {
	  background: "linear-gradient(90deg, #4f8cff, #78dcb4)",
	  opacity: 1,
	},

	progressFillIdle: {
	  background: "linear-gradient(90deg, rgba(79,140,255,0.45), rgba(255,255,255,0.22))",
	  opacity: 0.55,
	},

  progressTrack: {
    height: 3,
    background: "rgba(79,140,255,0.1)",
    borderRadius: 0,
    marginTop: 5,
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: 0,
  },
};