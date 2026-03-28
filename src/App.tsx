import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, 
  Trash2, 
  Play, 
  Pause, 
  Shuffle, 
  Download, 
  RotateCcw, 
  BrainCircuit,
  X,
  FileJson
} from 'lucide-react';
import { toPng } from 'html-to-image';
import './App.css';

type Category = 'general' | 'growth' | 'concept' | 'risk';

interface OrbitNode {
  id: string;
  text: string;
  category: Category;
  baseAngle: number;
  speed: number;
  parentId: string | null;
}

const CATEGORIES: Record<Category, { label: string; color: string; hue: number }> = {
  general: { label: 'General', color: '#00f2ff', hue: 190 },
  growth: { label: 'Growth', color: '#00ff88', hue: 140 },
  concept: { label: 'Concept', color: '#ffaa00', hue: 40 },
  risk: { label: 'Risk', color: '#ff4444', hue: 0 },
};

const PRIMARY_ORBIT_RADIUS = 550;
const CHILD_ORBIT_RADIUS = 150;
const MAX_TOTAL_NODES = 10;
const MIN_NODE_MARGIN = 40;

const wrapText = (text: string, maxCharsPerLine: number = 15, maxLines: number = 3) => {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const testLine = currentLine ? `${currentLine} ${word}` : word;

    if (testLine.length <= maxCharsPerLine) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
      
      if (lines.length >= maxLines) break;
    }
  }
  
  if (lines.length < maxLines && currentLine) {
    lines.push(currentLine);
  }

  // Check if we truncated
  const wordsUsed = lines.join(' ').replace(/\.\.\.$/, '').split(' ').length;
  if (wordsUsed < words.length && lines.length > 0) {
    const lastLine = lines[lines.length - 1];
    lines[lines.length - 1] = lastLine.length > maxCharsPerLine - 3 
      ? lastLine.substring(0, maxCharsPerLine - 3) + '...' 
      : lastLine + '...';
  }

  return lines;
};

const getNodeRadius = (isRoot: boolean, isPrimary: boolean) => {
  if (isRoot) return 140;
  if (isPrimary) return 100;
  return 75;
};

const App: React.FC = () => {
  const [mainTheme, setMainTheme] = useState<string>('Brainstorm Universe');
  const [nodes, setNodes] = useState<OrbitNode[]>([]);
  const [inputText, setInputText] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category>('general');
  const [currentTime, setCurrentTime] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const canvasRef = useRef<HTMLDivElement>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);

  const getPos = useCallback((node: OrbitNode, time: number, allNodes: OrbitNode[]): { x: number, y: number, angle: number } => {
    const angle = node.baseAngle + (time * node.speed);
    if (!node.parentId) {
      return {
        x: Math.cos(angle) * PRIMARY_ORBIT_RADIUS,
        y: Math.sin(angle) * PRIMARY_ORBIT_RADIUS,
        angle
      };
    }
    const parent = allNodes.find(n => n.id === node.parentId);
    if (!parent) return { x: 0, y: 0, angle };
    const parentPos = getPos(parent, time, allNodes);
    return {
      x: parentPos.x + Math.cos(angle) * CHILD_ORBIT_RADIUS,
      y: parentPos.y + Math.sin(angle) * CHILD_ORBIT_RADIUS,
      angle
    };
  }, []);

  // Load from localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem('brainstorm_theme');
    const savedNodes = localStorage.getItem('brainstorm_nodes');
    if (savedTheme) setMainTheme(savedTheme);
    if (savedNodes) setNodes(JSON.parse(savedNodes));
  }, []);

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('brainstorm_theme', mainTheme);
    localStorage.setItem('brainstorm_nodes', JSON.stringify(nodes));
  }, [mainTheme, nodes]);

  // Particle background effect
  useEffect(() => {
    if (!particleCanvasRef.current) return;
    const canvas = particleCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;

    const particles: {x: number, y: number, r: number, vx: number, vy: number, alpha: number}[] = [];
    for(let i=0; i<80; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.5 + 0.5,
        vx: (Math.random() - 0.5) * 0.2,
        vy: (Math.random() - 0.5) * 0.2,
        alpha: Math.random() * 0.3 + 0.1
      });
    }

    let frame: number;
    const animParticles = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0, 242, 255, 0.2)';
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
        ctx.globalAlpha = p.alpha;
        ctx.fill();
      });
      frame = requestAnimationFrame(animParticles);
    };
    animParticles();

    const handleResize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
    };
    window.addEventListener('resize', handleResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const lastTimeRef = useRef<number>(0);

  // Animation Loop for orbits
  const animate = useCallback((time: number) => {
    if (isPlaying) {
      const deltaTime = (time - lastTimeRef.current) / 1000;
      const nextTime = currentTime + deltaTime;
      setCurrentTime(nextTime);

      // Corrected physics for clusters
      setNodes(currentNodes => {
        if (currentNodes.length < 2) return currentNodes;
        let changed = false;
        const newNodes = [...currentNodes];

        for (let i = 0; i < newNodes.length; i++) {
          for (let j = i + 1; j < newNodes.length; j++) {
            const n1 = newNodes[i];
            const n2 = newNodes[j];
            
            // Interaction only between siblings (same parent)
            if (n1.parentId !== n2.parentId) continue;

            const r1 = getNodeRadius(false, !n1.parentId);
            const r2 = getNodeRadius(false, !n2.parentId);
            const minAllowedDist = r1 + r2 + MIN_NODE_MARGIN;

            const p1 = getPos(n1, nextTime, currentNodes);
            const p2 = getPos(n2, nextTime, currentNodes);

            const dx = p1.x - p2.x;
            const dy = p1.y - p2.y;
            const distSq = dx * dx + dy * dy;

            if (distSq < minAllowedDist * minAllowedDist) {
              const pushForce = 0.005;
              let diff = (p1.angle - p2.angle + Math.PI * 2) % (Math.PI * 2);
              if (diff > Math.PI) diff -= Math.PI * 2;
              
              const push = diff > 0 ? pushForce : -pushForce;
              newNodes[i] = { ...newNodes[i], baseAngle: newNodes[i].baseAngle + push };
              newNodes[j] = { ...newNodes[j], baseAngle: newNodes[j].baseAngle - push };
              changed = true;
            }
          }
        }
        return changed ? newNodes : currentNodes;
      });
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame((t) => animate(t));
  }, [isPlaying, currentTime]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame((t) => animate(t));
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [animate]);

  const addNode = (text: string, parentId: string | null = null) => {
    if (!text.trim()) return;

    if (nodes.length >= MAX_TOTAL_NODES) {
      setErrorMsg("Maximum 10 ideas total. Keep it focused!");
      setTimeout(() => setErrorMsg(null), 4000);
      return;
    }

    const speed = parentId ? 0.08 : 0.04;

    const siblings = nodes.filter(n => n.parentId === parentId);
    const totalSlots = parentId ? 8 : 10;
    const baseAngle = (siblings.length / totalSlots) * Math.PI * 2;

    const newNode: OrbitNode = {
      id: Math.random().toString(36).substr(2, 9),
      text: text.trim(),
      category: selectedCategory,
      baseAngle,
      speed: speed,
      parentId,
    };

    setNodes(prev => [...prev, newNode]);
    setInputText('');
    setSelectedParentId(null);
  };

  const deleteNodeAndDescendants = (id: string) => {
    setNodes(prev => {
      const idsToRemove = new Set([id]);
      let changed = true;
      while(changed) {
        changed = false;
        prev.forEach(n => {
          if (n.parentId && idsToRemove.has(n.parentId) && !idsToRemove.has(n.id)) {
            idsToRemove.add(n.id);
            changed = true;
          }
        });
      }
      return prev.filter(n => !idsToRemove.has(n.id));
    });
  };

  const clearAll = () => {
    if (window.confirm('Reset all ideas?')) {
      setNodes([]);
      setMainTheme('Brainstorm Universe');
      localStorage.clear();
    }
  };

  const shuffleNodes = () => {
    setNodes(prev => prev.map(n => ({
      ...n,
      baseAngle: Math.random() * Math.PI * 2,
      speed: 0.04 + Math.random() * 0.08
    })));
  };

  const exportAsPng = async () => {
    if (canvasRef.current) {
      try {
        const dataUrl = await toPng(canvasRef.current, { 
          backgroundColor: '#05070a',
          pixelRatio: 2,
          filter: (node) => {
            // Filter out control UIs from the PNG if needed
            return !node.classList?.contains('panel') && !node.classList?.contains('logo') && !node.classList?.contains('side-actions');
          }
        });
        const link = document.createElement('a');
        link.download = `brainstorm-${mainTheme.toLowerCase().replace(/\s+/g, '-')}.png`;
        link.href = dataUrl;
        link.click();
      } catch (err) {
        console.error('Export failed', err);
      }
    }
  };

  const downloadJson = () => {
    const data = { mainTheme, nodes };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `brainstorm-${mainTheme.toLowerCase().replace(/\s+/g, '-')}.json`;
    link.click();
  };

  const handleNodeClick = (node: OrbitNode | 'root') => {
    if (node === 'root') {
      setEditingId('root');
      setEditValue(mainTheme);
    } else {
      setEditingId(node.id);
      setEditValue(node.text);
      setSelectedCategory(node.category);
    }
  };

  const updateNodeText = () => {
    if (editingId === 'root') {
      setMainTheme(editValue);
    } else if (editingId) {
      setNodes(prev => prev.map(n => n.id === editingId ? { ...n, text: editValue, category: selectedCategory } : n));
    }
    setEditingId(null);
  };

  return (
    <div className="canvas-container" ref={canvasRef}>
      <div className="aurora" />
      <canvas className="particles-canvas" ref={particleCanvasRef} />
      <div className="logo">
        <BrainCircuit size={24} color="var(--accent-cyan)" />
        Brainstorm <span>Map</span>
      </div>

      <div className="side-actions">
        <button className="btn-circle" onClick={() => setIsPlaying(!isPlaying)} title={isPlaying ? "Pause Orbit" : "Play Orbit"}>
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button className="btn-circle" onClick={shuffleNodes} title="Shuffle Ideas">
          <Shuffle size={18} />
        </button>
        <button className="btn-circle" onClick={clearAll} title="Clear Everything">
          <RotateCcw size={18} />
        </button>
        <button className="btn-circle" onClick={exportAsPng} title="Export Artwork (PNG)">
          <Download size={18} />
        </button>
        <button className="btn-circle" onClick={downloadJson} title="Export Data (JSON)">
          <FileJson size={18} />
        </button>
      </div>

      <svg className="map-svg" viewBox="-1000 -1000 2000 2000" preserveAspectRatio="xMidYMid meet">
        <defs>
          <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="12" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          <linearGradient id="orbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.05)" />
            <stop offset="50%" stopColor="rgba(0,242,255,0.1)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.05)" />
          </linearGradient>
        </defs>

        {/* Orbit Lines with subtle gradient */}
        {/* Orbit Lines (only for primary) */}
        <circle cx="0" cy="0" r={PRIMARY_ORBIT_RADIUS} fill="none" stroke="url(#orbitGrad)" strokeWidth="1" className="orbit-line-anim" />

        {/* connections (for child nodes) */}
        {nodes.map(n => {
          if (!n.parentId) return null;
          const parent = nodes.find(p => p.id === n.parentId);
          if (!parent) return null;
          
          const pPos = getPos(parent, currentTime, nodes);
          const cPos = getPos(n, currentTime, nodes);
          
          return (
            <line 
              key={`line-${n.id}`}
              x1={pPos.x} y1={pPos.y}
              x2={cPos.x} y2={cPos.y}
              stroke={CATEGORIES[n.category].color}
              strokeOpacity="0.3"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          );
        })}

        {/* Center Node */}
        <motion.g
          animate={{ scale: [1, 1.03, 1] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          onClick={() => handleNodeClick('root')}
          style={{ cursor: 'pointer' }}
        >
          <circle 
            r={getNodeRadius(true, false)} 
            fill="rgba(0, 242, 255, 0.1)" 
            stroke="rgba(0, 242, 255, 0.7)" 
            strokeWidth="3" 
            filter="url(#glow)" 
          />
          <text 
            className="node-label-root" 
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="36" 
            fontWeight="900"
            letterSpacing="2px"
          >
            {wrapText(mainTheme, 10, 3).map((line, i, arr) => (
              <tspan 
                key={i} 
                x="0" 
                dy={i === 0 ? `-${(arr.length - 1) * 0.6}em` : '1.2em'}
              >
                {line.toUpperCase()}
              </tspan>
            ))}
          </text>
        </motion.g>

        {/* Orbiting Nodes */}
        <AnimatePresence>
          {nodes.map((node) => {
            const pos = getPos(node, currentTime, nodes);
            const isPrimary = !node.parentId;
            const isSelected = selectedParentId === node.id;
            const catInfo = CATEGORIES[node.category];

            return (
              <motion.g
                key={node.id}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1, x: pos.x, y: pos.y }}
                exit={{ opacity: 0, scale: 0 }}
                className="node-orbiting"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNodeClick(node);
                }}
              >
                <circle 
                  r={getNodeRadius(false, isPrimary)} 
                  fill={`${catInfo.color}22`} 
                  stroke={isSelected ? 'var(--accent-cyan)' : `${catInfo.color}88`} 
                  strokeWidth={isSelected ? 4 : 2}
                  filter={isSelected ? "url(#glow)" : ""}
                />
                <text 
                  className="node-label" 
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={isPrimary ? 48 : 36}
                  fontWeight="600"
                >
                  {wrapText(node.text, isPrimary ? 8 : 8, 3).map((line, i, arr) => (
                    <tspan 
                      key={i} 
                      x="0" 
                      dy={i === 0 ? `-${(arr.length - 1) * 0.6}em` : '1.2em'}
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
                
                {/* Branching button */}
                <motion.g
                  className="child-add-btn"
                  whileHover={{ scale: 1.2 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedParentId(isSelected ? null : node.id);
                  }}
                  transform={`translate(${getNodeRadius(false, isPrimary) * 0.7}, -${getNodeRadius(false, isPrimary) * 0.7})`}
                  style={{ cursor: 'pointer', visibility: (isSelected || isPrimary) ? 'visible' : 'hidden' }}
                >
                  <circle r="15" fill={catInfo.color} />
                  <text dy="0.35em" textAnchor="middle" fill="#000" fontSize="16" fontWeight="900">+</text>
                </motion.g>
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>

      {/* Editing Modal */}
      <AnimatePresence>
        {editingId && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="modal-overlay"
            onClick={() => setEditingId(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="editing-card"
              onClick={e => e.stopPropagation()}
            >
              <div className="card-header">
                <h3>{editingId === 'root' ? 'Change Central Theme' : 'Refine This Idea'}</h3>
                <X size={18} style={{ cursor: 'pointer' }} onClick={() => setEditingId(null)} />
              </div>
              <input 
                autoFocus
                value={editValue}
                onChange={e => setEditValue(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && updateNodeText()}
              />
              <div className="category-selector-modal">
                {(Object.keys(CATEGORIES) as Category[]).map(cat => (
                  <button 
                    key={cat} 
                    className={`cat-btn ${selectedCategory === cat ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(cat)}
                    style={{ backgroundColor: CATEGORIES[cat].color }}
                  />
                ))}
              </div>
              <div className="card-actions">
                <button className="btn-save" onClick={updateNodeText}>Apply Changes</button>
                {editingId !== 'root' && (
                  <button className="btn-delete" onClick={() => { deleteNodeAndDescendants(editingId); setEditingId(null); }}>
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Adding Input Panel */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="error-toast">
            {errorMsg}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="panel">
        <div className="category-selector">
          {(Object.keys(CATEGORIES) as Category[]).map(cat => (
            <button 
              key={cat} 
              className={`cat-btn ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
              style={{ backgroundColor: CATEGORIES[cat].color }}
              title={CATEGORIES[cat].label}
            />
          ))}
        </div>

        <div className={`input-container ${selectedParentId ? 'parent-selected' : ''}`}>
          {selectedParentId ? (
            <div className="parent-tag" onClick={() => setSelectedParentId(null)}>
              Sub of: {nodes.find(n => n.id === selectedParentId)?.text.substring(0, 8)}... <X size={12} />
            </div>
          ) : (
            <div className="primary-counter" title="Total ideas count">
              {nodes.length}/10
            </div>
          )}
          <input
            placeholder={selectedParentId ? "Add a related child node..." : "Add a core idea (Primary)..."}
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                addNode(inputText, selectedParentId);
              } else if (e.key === 'Tab') {
                e.preventDefault();
                if (selectedParentId) {
                  setSelectedParentId(null);
                } else {
                  const primaryNodes = nodes.filter(n => n.parentId === null);
                  const lastPrimary = primaryNodes[primaryNodes.length - 1];
                  if (lastPrimary) setSelectedParentId(lastPrimary.id);
                }
              }
            }}
          />
        </div>
        <button
          type="button"
          className="btn-circle btn-add"
          onClick={() => addNode(inputText, selectedParentId)}
          style={{ borderColor: CATEGORIES[selectedCategory].color }}
        >
          <Plus size={20} color={CATEGORIES[selectedCategory].color} />
        </button>
      </div>

      {nodes.length === 0 && !inputText && (
        <div className="empty-state">
          <motion.h2 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{ fontWeight: 300, letterSpacing: '4px' }}
          >
            EXPAND YOUR MIND
          </motion.h2>
          <p style={{ marginTop: '12px', opacity: 0.6, fontSize: '14px' }}>Add a concept to begin the mental orbit</p>
        </div>
      )}
      <div className="vignette" />
    </div>
  );
};

export default App;
