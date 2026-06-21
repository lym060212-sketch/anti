import React, { useState, useEffect, useRef } from 'react';
import { 
  Stethoscope, 
  Activity, 
  Clock, 
  Users, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  ChevronLeft, 
  Lock, 
  User, 
  ShieldCheck, 
  Thermometer, 
  UserCheck, 
  HelpCircle, 
  PlusCircle, 
  Sparkles,
  Plus
} from 'lucide-react';

const isElectron = !!(window.electronAPI && window.electronAPI.readDb);

export default function App() {
  // Navigation Steps:
  // 0: Main Screen
  // 1: Patient info & validation
  // 2: Symptoms Selection
  // 3: Doctor Selection & Live Wait Time
  const [step, setStep] = useState(0);

  // Database States
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [reservations, setReservations] = useState([]);
  
  // Patient Inputs
  const [patientName, setPatientName] = useState('');
  const [rrnFront, setRrnFront] = useState('');
  const [rrnBack, setRrnBack] = useState(''); // Stores the actual back digits
  
  // Security Keypad State
  const [showSecurityPad, setShowSecurityPad] = useState(false);
  const [securityKeys, setSecurityKeys] = useState([]);

  // Verification State
  const [isVerified, setIsVerified] = useState(false);
  const [verificationMsg, setVerificationMsg] = useState('');
  const [verificationType, setVerificationType] = useState(null); // 'success' | 'info' | 'error'

  // Symptoms Selection
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [customSymptom, setCustomSymptom] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  // Doctor Selection
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);

  // Modal State
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [bookingSummary, setBookingSummary] = useState(null);

  // Refs for focusing
  const rrnFrontRef = useRef(null);
  const rrnBackContainerRef = useRef(null);

  // Load Initial DB
  useEffect(() => {
    async function loadData() {
      if (isElectron) {
        try {
          const db = await window.electronAPI.readDb();
          setPatients(db.patients || []);
          // Check if doctors have current queues dynamically initialized
          const loadedDoctors = (db.doctors || []).map(doc => {
            if (!doc.queue) doc.queue = [];
            // If the doctor queue is empty but initialQueue exists, we can populate it with mock patients
            if (doc.queue.length === 0 && doc.initialQueue > 0) {
              const mockQueue = Array.from({ length: doc.initialQueue }, (_, i) => ({
                id: `mock-${doc.id}-${i}`,
                name: `대기자 ${String.fromCharCode(65 + i)}`,
                registeredAt: new Date(Date.now() - (i + 1) * 10 * 60 * 1000).toISOString()
              }));
              return { ...doc, queue: mockQueue };
            }
            return doc;
          });
          setDoctors(loadedDoctors);
          setReservations(db.reservations || []);
        } catch (e) {
          console.error("Failed to read Electron DB:", e);
          initMockLocalStorage();
        }
      } else {
        initMockLocalStorage();
      }
    }
    loadData();
  }, []);

  // Local Storage Fallback for Browsers
  const initMockLocalStorage = () => {
    const saved = localStorage.getItem('hospital_db');
    if (saved) {
      const db = JSON.parse(saved);
      setPatients(db.patients);
      setDoctors(db.doctors);
      setReservations(db.reservations);
    } else {
      const defaultDb = {
        patients: [
          { id: 1, name: "홍길동", rrnFront: "900101", rrnBack: "1234567", insurance: true, visits: 5 },
          { id: 2, name: "김철수", rrnFront: "850505", rrnBack: "1111111", insurance: true, visits: 2 },
          { id: 3, name: "이영희", rrnFront: "930707", rrnBack: "2222222", insurance: true, visits: 12 }
        ],
        doctors: [
          { id: 1, name: "홍길동", specialty: "내과 전문의", room: "제1진료실", initialQueue: 3, queue: [
            { id: "mock-1-0", name: "대기자 A" }, { id: "mock-1-1", name: "대기자 B" }, { id: "mock-1-2", name: "대기자 C" }
          ] },
          { id: 2, name: "이순신", specialty: "이비인후과 전문의", room: "제2진료실", initialQueue: 1, queue: [
            { id: "mock-2-0", name: "대기자 D" }
          ] },
          { id: 3, name: "신사임당", specialty: "소아청소년과 전문의", room: "제3진료실", initialQueue: 5, queue: [
            { id: "mock-3-0", name: "대기자 E" }, { id: "mock-3-1", name: "대기자 F" }, { id: "mock-3-2", name: "대기자 G" }, { id: "mock-3-3", name: "대기자 H" }, { id: "mock-3-4", name: "대기자 I" }
          ] }
        ],
        reservations: []
      };
      setPatients(defaultDb.patients);
      setDoctors(defaultDb.doctors);
      setReservations(defaultDb.reservations);
      localStorage.setItem('hospital_db', JSON.stringify(defaultDb));
    }
  };

  // Sync state back to Database
  const syncDatabase = async (updatedPatients, updatedDoctors, updatedReservations) => {
    const dbPayload = {
      patients: updatedPatients || patients,
      doctors: updatedDoctors || doctors,
      reservations: updatedReservations || reservations
    };

    if (isElectron) {
      try {
        await window.electronAPI.writeDb(dbPayload);
      } catch (err) {
        console.error("Failed to write to Electron DB:", err);
      }
    } else {
      localStorage.setItem('hospital_db', JSON.stringify(dbPayload));
    }
  };

  // ---------------- DYNAMIC LIVE SIMULATION ----------------
  // Simulates hospital updates in background (patients treated, new random bookings)
  useEffect(() => {
    const interval = setInterval(() => {
      setDoctors(prevDoctors => {
        const updated = prevDoctors.map(doc => {
          // Clone the queue
          let newQueue = [...doc.queue];
          
          // Simulation logic:
          const rand = Math.random();
          
          // 1. Patient finish treatment (20% chance if there is anyone in queue)
          if (rand < 0.20 && newQueue.length > 0) {
            // Remove the first patient in queue (finished treatment)
            newQueue.shift();
          } 
          // 2. New walk-in patient joins queue (15% chance, max queue limit of 15 for safety)
          else if (rand > 0.85 && newQueue.length < 15) {
            const mockName = `대기자 ${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`;
            newQueue.push({
              id: `sim-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              name: mockName,
              registeredAt: new Date().toISOString()
            });
          }

          return { ...doc, queue: newQueue };
        });

        // Persist simulation data to database silently
        syncDatabase(null, updated, null);
        return updated;
      });
    }, 15000); // Trigger every 15 seconds

    return () => clearInterval(interval);
  }, [doctors, patients, reservations]);

  // ---------------- PATIENT NAME VALIDATION ----------------
  const handleNameChange = (e) => {
    const value = e.target.value;
    // Allow only Korean and English characters (block numbers, spaces and special characters)
    const cleaned = value.replace(/[^a-zA-Zㄱ-ㅎㅏ-ㅣ가-힣]/g, '');
    setPatientName(cleaned);
  };

  // ---------------- RRN AUTO-FOCUS ----------------
  const handleRrnFrontChange = (e) => {
    const value = e.target.value.replace(/[^0-9]/g, '');
    if (value.length <= 6) {
      setRrnFront(value);
      if (value.length === 6) {
        // Open security keypad and focus
        setShowSecurityPad(true);
        generateShuffledKeys();
      }
    }
  };

  // ---------------- SECURITY KEYPAD SHUFFLING ----------------
  const generateShuffledKeys = () => {
    const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    // Fisher-Yates shuffle
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    
    // We construct 12 keys: 10 shuffled digits + '지우기' + '재설정'
    // Let's place '지우기' at index 9, the 10th digit at 10, '재설정' at 11
    const keypad = [...digits];
    keypad.splice(9, 0, '지우기');
    keypad.push('재설정');
    setSecurityKeys(keypad);
  };

  const handleKeypadPress = (key) => {
    if (key === '지우기') {
      setRrnBack(prev => prev.slice(0, -1));
    } else if (key === '재설정') {
      setRrnBack('');
    } else {
      if (rrnBack.length < 7) {
        setRrnBack(prev => prev + key);
      }
    }
    // Dynamic shuffling after each click for maximum security!
    generateShuffledKeys();
  };

  // Close security keypad when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (rrnBackContainerRef.current && !rrnBackContainerRef.current.contains(event.target)) {
        setShowSecurityPad(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ---------------- RETRIEVE & VERIFY PATIENT RECORD ----------------
  const verifyPatient = () => {
    if (!patientName.trim()) {
      alert("이름을 입력해주세요.");
      return;
    }
    if (rrnFront.length !== 6) {
      alert("주민등록번호 앞자리 6자리를 올바르게 입력해주세요.");
      return;
    }
    if (rrnBack.length !== 7) {
      alert("주민등록번호 뒷자리 7자리를 모두 입력해주세요.");
      return;
    }

    // Try matching patient in our patient list
    const matched = patients.find(p => 
      p.name === patientName && 
      p.rrnFront === rrnFront && 
      p.rrnBack === rrnBack
    );

    if (matched) {
      setIsVerified(true);
      setVerificationType('success');
      setVerificationMsg(`기존 내원 기록이 확인되었습니다. 기존 정보로 접수를 진행합니다. (보험 가입 여부: 확인완료)`);
      setCurrentPatientId(matched.id);
    } else {
      setIsVerified(true);
      setVerificationType('info');
      setVerificationMsg("신규 환자입니다. 초진 접수를 시작합니다. (보험 자격 가등록 완료)");
      setCurrentPatientId(null);
    }
  };

  const [currentPatientId, setCurrentPatientId] = useState(null);

  // Clear inputs when going back to main screen or restarting
  const resetAppForm = () => {
    setPatientName('');
    setRrnFront('');
    setRrnBack('');
    setIsVerified(false);
    setVerificationMsg('');
    setVerificationType(null);
    setSelectedSymptoms([]);
    setCustomSymptom('');
    setShowCustomInput(false);
    setSelectedDoctorId(null);
    setShowConfirmModal(false);
    setBookingSummary(null);
  };

  // ---------------- SYMPTOMS HANDLING ----------------
  const symptomsList = [
    { id: 'cold', label: '감기몸살 / 열 / 오한', desc: '기침, 가래, 고열, 두통, 전신 몸살', icon: <Thermometer size={20} /> },
    { id: 'wound', label: '외상 / 상처', desc: '찰과상, 열상, 타박상, 깁스 및 드레싱 소독 필요', icon: <Activity size={20} /> },
    { id: 'stomach', label: '복통 / 소화불량', desc: '체함, 복부 통증, 가스, 구토, 장염 증세', icon: <Activity size={20} /> },
    { id: 'chronic', label: '만성질환 통원', desc: '고혈압, 당뇨약 처방 및 정기 내원 치료', icon: <UserCheck size={20} /> },
    { id: 'custom', label: '기타 (직접 입력)', desc: '그 외 증상이나 상담 내용을 직접 적어주세요', icon: <PlusCircle size={20} /> }
  ];

  const handleSymptomToggle = (id) => {
    if (selectedSymptoms.includes(id)) {
      setSelectedSymptoms(prev => prev.filter(item => item !== id));
      if (id === 'custom') {
        setShowCustomInput(false);
        setCustomSymptom('');
      }
    } else {
      setSelectedSymptoms(prev => [...prev, id]);
      if (id === 'custom') {
        setShowCustomInput(true);
      }
    }
  };

  // ---------------- RESERVATION CONFIRMATION & SAVE ----------------
  const handleSelectDoctor = (id) => {
    setSelectedDoctorId(id);
  };

  const openConfirmation = () => {
    if (!selectedDoctorId) {
      alert("진료실(원장님)을 선택해주세요.");
      return;
    }
    const doctor = doctors.find(d => d.id === selectedDoctorId);
    
    // Compile symptoms readable array
    const resolvedSymptoms = selectedSymptoms.map(id => {
      if (id === 'custom') return `기타 (${customSymptom || '상세내용 없음'})`;
      const item = symptomsList.find(s => s.id === id);
      return item ? item.label : '';
    });

    // The patient waiting queue number is the current queue length + 1
    const waitingNumber = doctor.queue.length + 1;
    const estWaitTime = waitingNumber * 10;

    setBookingSummary({
      patientName,
      doctorName: doctor.name,
      roomName: doctor.room,
      specialty: doctor.specialty,
      symptoms: resolvedSymptoms.join(', '),
      waitingNumber,
      estWaitTime
    });

    setShowConfirmModal(true);
  };

  const confirmReservation = async () => {
    const doctor = doctors.find(d => d.id === selectedDoctorId);
    
    // 1. Add to doctor's queue
    const updatedDoctors = doctors.map(d => {
      if (d.id === selectedDoctorId) {
        const updatedQueue = [...d.queue, {
          id: `res-${Date.now()}`,
          name: patientName,
          registeredAt: new Date().toISOString()
        }];
        return { ...d, queue: updatedQueue };
      }
      return d;
    });

    // 2. Add patient if new to database
    let updatedPatients = [...patients];
    if (currentPatientId === null) {
      const newId = patients.length > 0 ? Math.max(...patients.map(p => p.id)) + 1 : 1;
      updatedPatients.push({
        id: newId,
        name: patientName,
        rrnFront,
        rrnBack,
        insurance: true,
        visits: 1
      });
    } else {
      updatedPatients = patients.map(p => {
        if (p.id === currentPatientId) {
          return { ...p, visits: p.visits + 1 };
        }
        return p;
      });
    }

    // 3. Add to reservations history list
    const newReservation = {
      id: `booking-${Date.now()}`,
      patientName,
      doctorId: selectedDoctorId,
      doctorName: doctor.name,
      roomName: doctor.room,
      symptoms: bookingSummary.symptoms,
      waitingNumber: bookingSummary.waitingNumber,
      estWaitTime: bookingSummary.estWaitTime,
      createdAt: new Date().toISOString()
    };
    const updatedReservations = [...reservations, newReservation];

    // Update states
    setDoctors(updatedDoctors);
    setPatients(updatedPatients);
    setReservations(updatedReservations);

    // Sync database
    await syncDatabase(updatedPatients, updatedDoctors, updatedReservations);

    alert("예약되었습니다.");
    
    // Done, go back to main screen
    resetAppForm();
    setStep(0);
  };

  return (
    <div className="app-container fade-in">
      
      {/* ---------------- APP HEADER / STEPPER ---------------- */}
      <header className="app-header">
        <div className="hospital-title">
          <Stethoscope size={26} />
          <span>아인스 스마트 병원 접수</span>
        </div>
        {step > 0 && (
          <div className="step-indicator">
            <span className={`step-dot ${step === 1 ? 'active' : 'completed'}`}></span>
            <span className={`step-dot ${step === 2 ? 'active' : step > 2 ? 'completed' : ''}`}></span>
            <span className={`step-dot ${step === 3 ? 'active' : ''}`}></span>
          </div>
        )}
      </header>

      {/* ---------------- STEP 0: MAIN HOME ---------------- */}
      {step === 0 && (
        <div className="main-screen fade-in">
          <div className="logo-container">
            <Sparkles size={36} />
          </div>
          <h1 className="hospital-name">편리한 모바일 대기 접수</h1>
          <p className="hospital-desc">
            방문하기 전 실시간 대기 정보를 미리 확인하고, 모바일 접수를 통해 원내 대기 시간을 획기적으로 줄여보세요.
          </p>
          
          <button className="btn-book" onClick={() => setStep(1)}>
            진료 접수하기
          </button>

          {/* Quick Doctor Live Queue Dashboard overview */}
          <div className="dashboard-summary">
            <h3>실시간 진료실별 대기 현황</h3>
            <div className="summary-cards-container">
              {doctors.map(doc => {
                const count = doc.queue.length;
                const time = count * 10;
                let level = "low";
                if (count > 4) level = "high";
                else if (count > 2) level = "medium";

                return (
                  <div key={doc.id} className="summary-card">
                    <span className="name">{doc.room} ({doc.name})</span>
                    <span className={`wait-badge ${level}`}>
                      대기 {count}명 ({time}분)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- STEP 1: PATIENT IDENTIFICATION ---------------- */}
      {step === 1 && (
        <div className="step-section fade-in">
          <h2 className="step-title">본인 인증 및 정보 조회</h2>
          <p className="step-subtitle">의료법에 따라 정확한 환자 정보 조회를 위하여 실명을 입력해주세요.</p>

          <div className="form-group">
            <label className="form-label">성함</label>
            <div style={{ position: 'relative' }}>
              <input 
                type="text" 
                className="input-field" 
                placeholder="홍길동"
                value={patientName}
                onChange={handleNameChange}
                disabled={isVerified}
              />
              <User size={18} style={{ position: 'absolute', right: '16px', top: '16px', color: 'var(--text-muted)' }} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">주민등록번호</label>
            <div className="rrn-input-wrapper">
              <input 
                type="text" 
                className="input-field" 
                placeholder="앞 6자리"
                maxLength={6}
                ref={rrnFrontRef}
                value={rrnFront}
                onChange={handleRrnFrontChange}
                disabled={isVerified}
                style={{ flex: 1, textAlign: 'center', letterSpacing: '4px' }}
              />
              <span className="rrn-divider">-</span>
              
              {/* Security back digits click input */}
              <div className="security-input-wrapper" ref={rrnBackContainerRef}>
                <div 
                  className={`security-input-display ${showSecurityPad ? 'focused' : ''}`}
                  onClick={() => !isVerified && setShowSecurityPad(true)}
                >
                  <div className="security-dots-container">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <span 
                        key={i} 
                        className={`security-dot ${i < rrnBack.length ? 'filled' : ''}`}
                      ></span>
                    ))}
                  </div>
                  <Lock size={16} style={{ color: 'var(--text-muted)' }} />
                </div>

                {/* Keypad popover floating panel */}
                {showSecurityPad && !isVerified && (
                  <div className="security-pad-popover">
                    <div className="security-pad-header">
                      <Lock size={12} />
                      <span>보안 셔플 키패드 작동 중</span>
                    </div>
                    <div className="security-pad-grid">
                      {securityKeys.map((key, index) => {
                        const isAction = key === '지우기' || key === '재설정';
                        return (
                          <button
                            key={index}
                            className={`security-pad-btn ${isAction ? 'action' : ''}`}
                            onClick={() => handleKeypadPress(key)}
                          >
                            {key}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {!isVerified ? (
            <button 
              className="btn-next" 
              style={{ width: '100%', padding: '16px', borderRadius: '12px', marginTop: '16px' }}
              onClick={verifyPatient}
              disabled={!patientName.trim() || rrnFront.length !== 6 || rrnBack.length !== 7}
            >
              조회 및 유효성 검증
            </button>
          ) : (
            <div className={`info-alert ${verificationType === 'success' ? 'success' : 'info'}`}>
              {verificationType === 'success' ? <ShieldCheck size={24} /> : <AlertCircle size={24} />}
              <div className="info-alert-text">{verificationMsg}</div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- STEP 2: SYMPTOMS CHECKLIST ---------------- */}
      {step === 2 && (
        <div className="step-section fade-in">
          <h2 className="step-title">증상 및 진료 이유 선택</h2>
          <p className="step-subtitle">환자분의 주된 불편 증상을 선택해주세요. 중복 선택이 가능합니다.</p>

          <div className="symptoms-grid">
            {symptomsList.map(symptom => {
              const selected = selectedSymptoms.includes(symptom.id);
              return (
                <div 
                  key={symptom.id} 
                  className={`symptom-card ${selected ? 'selected' : ''}`}
                  onClick={() => handleSymptomToggle(symptom.id)}
                >
                  <div className="symptom-icon">
                    {symptom.icon}
                  </div>
                  <div className="symptom-info">
                    <div className="symptom-title">{symptom.label}</div>
                    <div className="symptom-desc">{symptom.desc}</div>
                  </div>
                  <div className="symptom-checkbox">
                    {selected && <CheckCircle2 size={16} style={{ fill: 'currentColor', color: 'var(--text-white)' }} />}
                  </div>
                </div>
              );
            })}
          </div>

          {showCustomInput && (
            <div className="custom-symptom-input-wrapper">
              <label className="form-label">기타 증상 내용 입력</label>
              <textarea 
                className="input-field" 
                rows={3}
                placeholder="구체적인 아픈 증상을 간략히 적어주세요."
                value={customSymptom}
                onChange={(e) => setCustomSymptom(e.target.value)}
                style={{ resize: 'none', fontFamily: 'inherit' }}
              />
            </div>
          )}
        </div>
      )}

      {/* ---------------- STEP 3: DOCTOR SELECTION ---------------- */}
      {step === 3 && (
        <div className="step-section fade-in">
          <h2 className="step-title">담당 의료진 선택</h2>
          <p className="step-subtitle">진료실별 담당 원장님과 실시간 대기 시간을 확인하고 선택해주세요.</p>

          <div className="doctor-cards-grid">
            {doctors.map(doc => {
              const selected = selectedDoctorId === doc.id;
              const count = doc.queue.length;
              const time = count * 10;
              let level = "low";
              if (count > 4) level = "high";
              else if (count > 2) level = "medium";

              return (
                <div 
                  key={doc.id}
                  className={`doctor-card ${selected ? 'selected' : ''}`}
                  onClick={() => handleSelectDoctor(doc.id)}
                >
                  <div className="doctor-profile">
                    <div className="doctor-avatar">
                      <Stethoscope size={28} />
                    </div>
                    <div>
                      <div className="doctor-name-tag">{doc.room} {doc.name} 원장</div>
                      <div className="doctor-specialty">{doc.specialty}</div>
                      <div className="doctor-room">원내 접수대 대기열 연동</div>
                    </div>
                  </div>
                  <div className="doctor-wait-info">
                    <div className="doctor-wait-count">대기 {count}명</div>
                    <div className="doctor-wait-time">
                      예상 대기 시간: <span>{time}분</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- STEP NAVIGATION FOOTER ---------------- */}
      {step > 0 && (
        <footer className="navigation-footer">
          <button 
            className="btn-nav btn-back" 
            onClick={() => {
              if (step === 1) {
                resetAppForm();
                setStep(0);
              } else {
                setStep(step - 1);
              }
            }}
          >
            <ChevronLeft size={16} />
            <span>이전</span>
          </button>

          <button 
            className="btn-nav btn-next"
            disabled={
              (step === 1 && !isVerified) || 
              (step === 2 && selectedSymptoms.length === 0) || 
              (step === 3 && !selectedDoctorId)
            }
            onClick={() => {
              if (step === 1) setStep(2);
              else if (step === 2) setStep(3);
              else if (step === 3) openConfirmation();
            }}
          >
            <span>{step === 3 ? '접수 완료하기' : '다음'}</span>
            <ChevronRight size={16} />
          </button>
        </footer>
      )}

      {/* ---------------- SUMMARY MODAL (예약 완료 최종 요약) ---------------- */}
      {showConfirmModal && bookingSummary && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <div className="modal-success-icon">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="modal-title">접수 최종 확인 및 예약</h3>
              <p className="modal-subtitle">입력하신 예약 정보를 최종 확인해 주세요.</p>
            </div>

            <div className="summary-list">
              <div className="summary-row">
                <span className="summary-label">환자 성함</span>
                <span className="summary-value">{bookingSummary.patientName}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">선택 진료실</span>
                <span className="summary-value">{bookingSummary.roomName} ({bookingSummary.doctorName} 원장)</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">호소 증상</span>
                <span className="summary-value">{bookingSummary.symptoms}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">대기 번호</span>
                <span className="summary-value highlight">{bookingSummary.waitingNumber}번</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">예상 대기시간</span>
                <span className="summary-value">약 {bookingSummary.estWaitTime}분 내외</span>
              </div>
            </div>

            <div className="modal-footer">
              <button 
                className="btn-modal-cancel" 
                onClick={() => setShowConfirmModal(false)}
              >
                돌아가기
              </button>
              <button 
                className="btn-modal-confirm" 
                onClick={confirmReservation}
              >
                접수 확정하기
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
