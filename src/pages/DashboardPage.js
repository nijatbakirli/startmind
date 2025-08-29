// src/pages/DashboardPage.js
import React, { useState, useEffect, useRef } from 'react';
import { auth, db } from '../services/firebase'; // Import db
import { signOut } from 'firebase/auth';
import { collection, addDoc, query, onSnapshot, orderBy, serverTimestamp, doc, getDocs, writeBatch, deleteDoc, updateDoc } from "firebase/firestore"; // Import Firestore functions
import jspdf from 'jspdf';

// --- UI Components ---

const parseMarkdown = (text) => {
    let html = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/## (.*?)(?:\n|$)/g, '<h2 class="text-xl font-bold mt-4 mb-2">$1</h2>')
        .replace(/# (.*?)(?:\n|$)/g, '<h1 class="text-2xl font-bold mt-4 mb-2">$1</h1>');

    const lines = html.split('\n');
    let inList = false;
    html = lines.map(line => {
        const trimmedLine = line.trim();
        if (trimmedLine.startsWith('* ')) {
            const listItem = `<li>${trimmedLine.substring(2)}</li>`;
            if (!inList) {
                inList = true;
                return `<ul class="list-disc pl-5 space-y-1 mt-2">${listItem}`;
            }
            return listItem;
        } else {
            if (inList) {
                inList = false;
                return `</ul><p class="mt-2">${trimmedLine}</p>`;
            }
            return `<p>${trimmedLine}</p>`;
        }
    }).join('');

    if (inList) {
        html += '</ul>';
    }

    return html.replace(/<p><\/p>/g, '');
};

const Message = ({ msg, activeConversationId, user }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState(msg.text);

    const handleSave = async () => {
        if (editText.trim() === '' || !msg.id) return;
        const messageRef = doc(db, "userChats", user.uid, "conversations", activeConversationId, "messages", msg.id);
        await updateDoc(messageRef, { text: editText });
        setIsEditing(false);
    };

    if (isEditing) {
        return (
            <div className="flex w-full justify-start">
                <div className="w-full max-w-2xl">
                    <textarea 
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full p-4 rounded-lg bg-gray-900 text-gray-200 border border-gray-600 focus:ring-indigo-500 focus:border-indigo-500"
                        rows={10}
                    />
                    <div className="flex justify-end space-x-2 mt-2">
                        <button onClick={() => setIsEditing(false)} className="px-4 py-2 rounded-md bg-gray-600 hover:bg-gray-500 text-white">Cancel</button>
                        <button onClick={handleSave} className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white">Save</button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={`flex w-full ${msg.isUser ? 'justify-end' : 'justify-start'}`} onDoubleClick={() => !msg.isUser && msg.id && setIsEditing(true)}>
            <div className={`max-w-2xl p-4 rounded-lg shadow-md ${msg.isUser ? 'bg-indigo-500 text-white' : 'bg-gray-800 text-gray-300'}`}>
                <div className="prose-styles" dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.text) }} />
            </div>
        </div>
    );
};

const TypingIndicator = () => (
    <div className="flex justify-start w-full">
        <div className="max-w-2xl p-4 rounded-lg bg-gray-800 shadow-md">
            <div className="flex items-center space-x-1.5">
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
            </div>
        </div>
    </div>
);

const FinancialInputForm = ({ onSubmit, isLoading, language }) => {
    const [financials, setFinancials] = useState({
        startupCosts: '',
        monthlyCosts: '',
        productCost: '',
        sellingPrice: '',
        monthlySales: '',
        scenario: 'Realistic',
    });
    const handleChange = (e) => setFinancials(prev => ({ ...prev, [e.target.name]: e.target.value }));
    const handleSubmit = (e) => { e.preventDefault(); onSubmit(financials); };

    const t = {
        title: language === 'Russian' ? 'Пожалуйста, предоставьте ваши финансовые оценки:' : 'Please provide your financial estimates:',
        startupCosts: language === 'Russian' ? 'Единовременные стартовые затраты ($)' : 'One-Time Startup Costs ($)',
        monthlyCosts: language === 'Russian' ? 'Повторяющиеся ежемесячные затраты ($)' : 'Recurring Monthly Costs ($)',
        productCost: language === 'Russian' ? 'Средняя стоимость продукта ($)' : 'Average Product Cost ($)',
        sellingPrice: language === 'Russian' ? 'Средняя цена продажи ($)' : 'Average Selling Price ($)',
        monthlySales: language === 'Russian' ? 'Предполагаемые ежемесячные продажи (ед.)' : 'Estimated Monthly Sales (Units)',
        outlook: language === 'Russian' ? 'Прогноз роста' : 'Growth Outlook',
        minimalistic: language === 'Russian' ? 'Минималистичный' : 'Minimalistic',
        realistic: language === 'Russian' ? 'Реалистичный' : 'Realistic',
        optimistic: language === 'Russian' ? 'Оптимистичный' : 'Optimistic',
        calculate: language === 'Russian' ? 'Рассчитать финансы' : 'Calculate Financials',
        calculating: language === 'Russian' ? 'Расчет...' : 'Calculating...',
    };

    return (
        <div className="flex justify-start w-full">
            <form onSubmit={handleSubmit} className="max-w-2xl p-4 rounded-lg bg-gray-800 shadow-sm border border-gray-600 w-full space-y-4">
                <p className="font-semibold text-gray-300">{t.title}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="startupCosts" className="block text-sm font-medium text-gray-400">{t.startupCosts}</label>
                        <input type="number" name="startupCosts" id="startupCosts" value={financials.startupCosts} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-white" placeholder="e.g., 1500" />
                    </div>
                    <div>
                        <label htmlFor="monthlyCosts" className="block text-sm font-medium text-gray-400">{t.monthlyCosts}</label>
                        <input type="number" name="monthlyCosts" id="monthlyCosts" value={financials.monthlyCosts} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-white" placeholder="e.g., 250" />
                    </div>
                    <div>
                        <label htmlFor="productCost" className="block text-sm font-medium text-gray-400">{t.productCost}</label>
                        <input type="number" name="productCost" id="productCost" value={financials.productCost} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-white" placeholder="e.g., 15" />
                    </div>
                    <div>
                        <label htmlFor="sellingPrice" className="block text-sm font-medium text-gray-400">{t.sellingPrice}</label>
                        <input type="number" name="sellingPrice" id="sellingPrice" value={financials.sellingPrice} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-white" placeholder="e.g., 40" />
                    </div>
                    <div className="md:col-span-2">
                        <label htmlFor="monthlySales" className="block text-sm font-medium text-gray-400">{t.monthlySales}</label>
                        <input type="number" name="monthlySales" id="monthlySales" value={financials.monthlySales} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-white" placeholder="e.g., 100" />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-400">{t.outlook}</label>
                        <div className="mt-2 flex space-x-4">
                            {[t.minimalistic, t.realistic, t.optimistic].map(scenario => (
                                <label key={scenario} className="flex items-center">
                                    <input type="radio" name="scenario" value={scenario} checked={financials.scenario === scenario} onChange={handleChange} className="form-radio h-4 w-4 text-indigo-600 bg-gray-700 border-gray-600 focus:ring-indigo-500" />
                                    <span className="ml-2 text-sm text-gray-300">{scenario}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                </div>
                <button type="submit" disabled={isLoading} className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400">
                    {isLoading ? t.calculating : t.calculate}
                </button>
            </form>
        </div>
    );
};

const WelcomeScreen = ({ onExampleClick, language }) => (
    <div className="text-center my-auto px-4">
        <h1 className="text-4xl font-bold text-white">StartMind</h1>
        <p className="mt-2 text-gray-300">{language === 'Russian' ? 'Ваш генератор бизнес-планов на базе ИИ.' : 'Your AI-powered business plan generator.'}</p>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto">
            <button onClick={() => onExampleClick("A subscription box for eco-friendly dog toys")} className="p-4 border border-gray-600 rounded-lg hover:bg-gray-700 transition-colors text-left">
                <p className="font-semibold text-white">Eco-friendly Dog Toys</p>
                <p className="text-sm text-gray-400">Subscription box model</p>
            </button>
            <button onClick={() => onExampleClick("A mobile car wash service that uses waterless products")} className="p-4 border border-gray-600 rounded-lg hover:bg-gray-700 transition-colors text-left">
                <p className="font-semibold text-white">Mobile Car Wash</p>
                <p className="text-sm text-gray-400">Waterless and eco-friendly</p>
            </button>
        </div>
    </div>
);


const DashboardPage = ({ user }) => {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [conversationStage, setConversationStage] = useState('initial');
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [language, setLanguage] = useState('English');
  const chatContentRef = useRef(null);
  const textareaRef = useRef(null);

  // --- Firestore Logic ---

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "userChats", user.uid, "conversations"), orderBy("timestamp", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const convos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setConversations(convos);
        if (!activeConversationId && convos.length > 0) {
            setActiveConversationId(convos[0].id);
        } else if (convos.length === 0) {
            setActiveConversationId(null);
        }
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (!activeConversationId) {
        setMessages([]);
        return;
    }

    const q = query(collection(db, "userChats", user.uid, "conversations", activeConversationId, "messages"), orderBy("timestamp", "asc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const history = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setMessages(history.length > 0 ? history : []);
        const lastMessage = history[history.length - 1];
        if (lastMessage?.text.includes("Please provide your financial estimates") || lastMessage?.text.includes("предоставьте ваши финансовые оценки")) {
            setConversationStage('gathering_financials');
        } else if (lastMessage?.text.includes("Would you like me to calculate the financial model") || lastMessage?.text.includes("Хотите, чтобы я рассчитал финансовую модель")) {
            setConversationStage('awaiting_financials_confirmation');
        } else {
            setConversationStage('initial');
        }
    });
    return () => unsubscribe();
  }, [user, activeConversationId]);
  
  // Effect to scroll to bottom
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Effect for autosizing textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
        textarea.style.height = 'auto';
        textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [prompt]);

  const handleScroll = () => {
    const chatEl = chatContentRef.current;
    if (chatEl) {
        const isScrolledUp = chatEl.scrollHeight - chatEl.clientHeight > chatEl.scrollTop + 150;
        setShowScrollButton(isScrolledUp);
    }
  };

  const scrollToBottom = () => {
    chatContentRef.current?.scrollTo({ top: chatContentRef.current.scrollHeight, behavior: 'smooth' });
  };
  
  const saveMessage = async (message, convoId) => {
    if (!convoId) return null;
    try {
        const docRef = await addDoc(collection(db, "userChats", user.uid, "conversations", convoId, "messages"), {
            ...message,
            timestamp: serverTimestamp()
        });
        return docRef.id;
    } catch (error) { 
        console.error("Error saving message: ", error);
        return null;
    }
  };

  // --- Handlers ---

  const handleSignOut = () => signOut(auth).catch(error => console.error("Sign out error", error));

  const handleNewPlan = () => {
      setActiveConversationId(null);
      setPrompt('');
      setConversationStage('initial');
      setSidebarOpen(false);
  };

  const handleDeleteConversation = async (e, convoId) => {
    e.stopPropagation();
    const messagesRef = collection(db, "userChats", user.uid, "conversations", convoId, "messages");
    const messagesSnapshot = await getDocs(messagesRef);
    const batch = writeBatch(db);
    messagesSnapshot.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    await deleteDoc(doc(db, "userChats", user.uid, "conversations", convoId));
    if (activeConversationId === convoId) setActiveConversationId(null);
  };

  const handleGenerate = async (initialPrompt = prompt) => {
    const finalPrompt = initialPrompt.trim();
    if (!finalPrompt) return;
    
    let currentConvoId = activeConversationId;
    const userMessage = { text: finalPrompt, isUser: true };

    if (!currentConvoId) {
        const convoRef = await addDoc(collection(db, "userChats", user.uid, "conversations"), {
            title: finalPrompt.substring(0, 40) + (finalPrompt.length > 40 ? "..." : ""),
            timestamp: serverTimestamp()
        });
        currentConvoId = convoRef.id;
        setActiveConversationId(currentConvoId);
    }
    
    await saveMessage(userMessage, currentConvoId);
    setPrompt('');

    if (conversationStage === 'awaiting_financials_confirmation') {
        if (finalPrompt.toLowerCase().includes('yes') || finalPrompt.toLowerCase().includes('да')) {
            const aiMessage = { text: language === 'Russian' ? "Отлично! Пожалуйста, предоставьте ваши финансовые оценки в форме ниже." : "Great! Please provide your financial estimates in the form below.", isUser: false };
            await saveMessage(aiMessage, currentConvoId);
        } else {
            const aiMessage = { text: language === 'Russian' ? "Хорошо, дайте мне знать, если передумаете. Вы можете начать новый план в любое время." : "Okay, let me know if you change your mind. You can start a new plan anytime.", isUser: false };
            await saveMessage(aiMessage, currentConvoId);
        }
        return;
    }

    setIsLoading(true);

    try {
        const langInstruction = language === 'Russian' ? ' Please provide the response in Russian.' : '';
        const currentChatHistory = [...messages, userMessage].map(m => ({
            role: m.isUser ? "user" : "model",
            parts: [{ text: m.text }]
        }));
        
        const detailedPrompt = `Generate a comprehensive and professional business plan for the following idea: "${finalPrompt}". The plan should include the following sections in detail: 1. Executive Summary 2. Company Description 3. Market Analysis 4. Organization and Management 5. Products or Services 6. Marketing and Sales Strategy 7. Financial Projections. Use placeholders like '[Amount]' for all specific financial figures.${langInstruction}`;

        const payload = { contents: currentChatHistory.concat({ role: "user", parts: [{ text: detailedPrompt }] }) };
        const apiKey = "AIzaSyAORSelxtEbbqupaxamdNLBsUa15jOQPmc"; // Your Gemini API key
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        const response = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (!response.ok) throw new Error(`API call failed: ${response.status}`);
        const result = await response.json();
        if (!result.candidates?.[0]?.content?.parts) throw new Error("Invalid API response");
        
        const template = { text: result.candidates[0].content.parts[0].text, isUser: false, isPlan: true, isTemplate: true };
        const followupText = language === 'Russian' 
            ? "Хотите, чтобы я рассчитал финансовую модель для вас? Пожалуйста, введите 'да', чтобы продолжить."
            : "Would you like me to calculate the financial model for you? Please type 'yes' to continue.";
        const followup = { text: followupText, isUser: false };
        
        await saveMessage(template, currentConvoId);
        await saveMessage(followup, currentConvoId);

    } catch (error) {
        console.error("Error generating business plan:", error);
        await saveMessage({ text: "Sorry, an error occurred. Please try again.", isUser: false }, currentConvoId);
    } finally {
        setIsLoading(false);
    }
  };

  const handleFinancialsSubmit = async (financials) => {
      setIsLoading(true);
      const templateMessage = messages.find(m => m.isTemplate);
      if (!templateMessage || !activeConversationId) { setIsLoading(false); return; }

      try {
          const langInstruction = language === 'Russian' ? ' Output the complete, updated business plan in Russian.' : ' Output the complete, updated business plan.';
          const finalPrompt = `Here is a business plan template: \n\n${templateMessage.text}\n\n Here is the user's financial data: \n - One-Time Startup Costs: $${financials.startupCosts} \n - Recurring Monthly Costs: $${financials.monthlyCosts} \n - Average Product Cost per unit: $${financials.productCost} \n - Average Selling Price per unit: $${financials.sellingPrice} \n - Estimated Monthly Sales (Units): ${financials.monthlySales} \n - Growth Outlook: ${financials.scenario}\n\n Please fill in the 'Financial Projections' section with detailed calculations. Based on the selected Growth Outlook, adjust your projections. For 'Minimalistic', assume sales are 25% lower than estimated. For 'Realistic', use the user's estimate. For 'Optimistic', assume sales are 25% higher. Calculate a 12-month revenue forecast, a detailed break-even analysis, and a projected profit and loss statement. Show your work and clearly label the projections with the chosen scenario.${langInstruction}`;
          const payload = { contents: [{ role: "user", parts: [{ text: finalPrompt }] }] };
          const apiKey = "AIzaSyAORSelxtEbbqupaxamdNLBsUa15jOQPmc"; // Your Gemini API key
          const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

          const response = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
          if (!response.ok) throw new Error(`API call failed: ${response.status}`);
          const result = await response.json();
          if (!result.candidates?.[0]?.content?.parts) throw new Error("Invalid API response");

          await saveMessage({ text: result.candidates[0].content.parts[0].text, isUser: false, isPlan: true }, activeConversationId);
      } catch (error) {
          console.error("Error generating final plan:", error);
          await saveMessage({ text: "Sorry, I had trouble with the calculations.", isUser: false }, activeConversationId);
      } finally {
          setIsLoading(false);
      }
  };

  const handleSwotAnalysis = async () => {
    const businessPlanMessage = messages.find(msg => msg.isPlan && !msg.isTemplate);
    if (!businessPlanMessage || !activeConversationId) return;

    setIsLoading(true);
    try {
        const langInstruction = language === 'Russian' ? ' Please generate the SWOT analysis in Russian.' : '';
        const swotPrompt = `Based on the following business plan, please generate a detailed SWOT analysis. Identify the key Strengths, Weaknesses, Opportunities, and Threats.\n\nBusiness Plan:\n${businessPlanMessage.text}${langInstruction}`;
        const payload = { contents: [{ role: "user", parts: [{ text: swotPrompt }] }] };
        const apiKey = "AIzaSyAORSelxtEbbqupaxamdNLBsUa15jOQPmc"; // Your Gemini API key
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        const response = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (!response.ok) throw new Error(`API call failed: ${response.status}`);
        const result = await response.json();
        if (!result.candidates?.[0]?.content?.parts) throw new Error("Invalid API response");

        await saveMessage({ text: result.candidates[0].content.parts[0].text, isUser: false, isPlan: true }, activeConversationId);
    } catch (error) {
        console.error("Error generating SWOT analysis:", error);
        await saveMessage({ text: "Sorry, I had trouble generating the SWOT analysis.", isUser: false }, activeConversationId);
    } finally {
        setIsLoading(false);
    }
  };

  const handleExportPDF = () => {
    const businessPlanMessage = messages.find(msg => msg.isPlan && !msg.isTemplate);
    const conversation = conversations.find(c => c.id === activeConversationId);
    if (!businessPlanMessage || !conversation) return;
    
    const pdf = new jspdf('p', 'mm', 'a4');
    const { text } = businessPlanMessage;
    const margin = 15, pageWidth = pdf.internal.pageSize.getWidth(), pageHeight = pdf.internal.pageSize.getHeight();
    
    // --- Cover Page ---
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(28);
    pdf.text("Business Plan", pageWidth / 2, pageHeight / 2 - 20, { align: 'center' });
    pdf.setFontSize(18);
    pdf.text(conversation.title, pageWidth / 2, pageHeight / 2 - 10, { align: 'center' });
    
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(12);
    pdf.text(`Prepared for: ${user.displayName}`, pageWidth / 2, pageHeight / 2 + 10, { align: 'center' });
    pdf.text(`Date: ${new Date().toLocaleDateString()}`, pageWidth / 2, pageHeight / 2 + 20, { align: 'center' });

    // --- Generate Content and TOC Data ---
    const tocEntries = [];
    const contentPages = [];
    let pageContent = [];
    let cursorY = margin;
    
    const addLineToPage = (line, font, size, color) => {
        const lines = pdf.setFont(font[0], font[1]).setFontSize(size).setTextColor(color).splitTextToSize(line, pageWidth - margin * 2);
        lines.forEach(l => {
            if (cursorY + 6 > pageHeight - margin) {
                contentPages.push(pageContent);
                pageContent = [];
                cursorY = margin;
            }
            pageContent.push({ text: l, y: cursorY, font, size, color });
            cursorY += 6;
        });
    };

    text.split('\n').forEach(line => {
        if (!line.trim()) return;
        const isMainHeading = /^\s*(\d+\.|[#*]+\s*\d+\.)/.test(line);
        if (isMainHeading) {
            cursorY += 7;
            if (cursorY > pageHeight - margin) {
                contentPages.push(pageContent);
                pageContent = [];
                cursorY = margin;
            }
            tocEntries.push({ title: line.replace(/[#*]/g, '').trim(), page: contentPages.length + 1 });
            addLineToPage(line.replace(/[#*]/g, '').trim(), ["helvetica", "bold"], 14, 0);
        } else {
            addLineToPage(line.replace(/[#*]/g, '').trim(), ["helvetica", "normal"], 11, 0);
        }
    });
    contentPages.push(pageContent);

    // --- Table of Contents Page ---
    pdf.addPage();
    pdf.setFont("helvetica", "bold").setFontSize(20).text("Table of Contents", pageWidth / 2, margin, { align: 'center' });
    cursorY = margin + 20;
    pdf.setFont("helvetica", "normal").setFontSize(12);
    tocEntries.forEach(entry => {
        pdf.text(entry.title, margin, cursorY);
        pdf.text(entry.page.toString(), pageWidth - margin, cursorY, { align: 'right' });
        cursorY += 10;
    });

    // --- Render Content Pages ---
    contentPages.forEach((page, pageIndex) => {
        pdf.addPage();
        page.forEach(line => {
            pdf.setFont(line.font[0], line.font[1]).setFontSize(line.size).setTextColor(line.color).text(line.text, margin, line.y);
        });
        pdf.setFontSize(10).setTextColor(150);
        pdf.text(conversation.title, margin, pageHeight - 10);
        pdf.text(`Page ${pageIndex + 1 + 2}`, pageWidth - margin, pageHeight - 10, { align: 'right' });
    });

    pdf.save(`${conversation.title}.pdf`);
  };

  return (
    <div className="flex h-screen bg-gray-900 text-gray-800 overflow-hidden">
      {/* Mobile Sidebar Toggle */}
      <div className="sm:hidden absolute top-4 left-4 z-30">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-md bg-gray-800 text-white">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
          </button>
      </div>
      
      {/* Backdrop Overlay */}
      {sidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-black bg-opacity-50 z-10 sm:hidden"></div>}

      {/* Sidebar */}
      <div className={`w-64 flex-shrink-0 flex-col bg-gray-800 p-4 flex transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} sm:translate-x-0 fixed sm:relative h-full z-20`}>
        <div className="font-bold text-2xl mb-6 text-white">StartMind</div>
        <button onClick={handleNewPlan} className="w-full text-left bg-indigo-600 hover:bg-indigo-700 text-white rounded-md p-3 transition-colors duration-200 mb-4 flex items-center space-x-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg>
            <span>{language === 'Russian' ? 'Новый бизнес-план' : 'New Business Plan'}</span>
        </button>
        <div className="flex-grow overflow-y-auto space-y-2 pr-2 custom-scrollbar">
            {conversations.map(convo => (
                <div key={convo.id} className={`flex items-center justify-between p-2 rounded-md group transition-colors duration-200 ${activeConversationId === convo.id ? 'bg-gray-700' : 'hover:bg-gray-700'}`}>
                    <button onClick={() => {setActiveConversationId(convo.id); setSidebarOpen(false);}} className="flex-grow text-left truncate text-sm text-gray-300">{convo.title}</button>
                    <button onClick={(e) => handleDeleteConversation(e, convo.id)} className="ml-2 p-1 rounded-md text-gray-400 hover:bg-gray-600 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                </div>
            ))}
        </div>
        
        {/* Language Selector */}
        <div className="mt-4 border-t border-gray-700 pt-4">
            <span className="text-sm font-medium text-gray-400">{language === 'Russian' ? 'Язык' : 'Language'}</span>
            <div className="mt-2 flex rounded-md shadow-sm">
                <button
                    onClick={() => setLanguage('English')}
                    className={`px-4 py-2 w-full text-sm font-medium rounded-l-md transition-colors ${language === 'English' ? 'bg-indigo-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
                >
                    EN
                </button>
                <button
                    onClick={() => setLanguage('Russian')}
                    className={`px-4 py-2 w-full text-sm font-medium rounded-r-md transition-colors ${language === 'Russian' ? 'bg-indigo-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
                >
                    RU
                </button>
            </div>
        </div>

        <div className="flex items-center space-x-3 border-t border-gray-700 pt-4 mt-4">
            <img src={user.photoURL} alt="User" className="w-10 h-10 rounded-full" />
            <div>
                <p className="font-semibold text-white">{user.displayName}</p>
                <button onClick={handleSignOut} className="text-sm text-gray-400 hover:text-white">{language === 'Russian' ? 'Выйти' : 'Sign Out'}</button>
            </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-gray-700 text-gray-300">
        <div className="relative flex-1 flex flex-col items-center overflow-hidden">
            <div ref={chatContentRef} onScroll={handleScroll} className="w-full max-w-4xl flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                {messages.length > 0 ? (
                    messages.map((msg, index) => <Message key={msg.id || index} msg={msg} user={user} activeConversationId={activeConversationId} />)
                ) : (
                    <WelcomeScreen onExampleClick={(examplePrompt) => { setPrompt(examplePrompt); handleGenerate(examplePrompt); }} language={language} />
                )}
                {isLoading && <TypingIndicator />}
                {conversationStage === 'gathering_financials' && !isLoading && <FinancialInputForm onSubmit={handleFinancialsSubmit} isLoading={isLoading} language={language} />}
            </div>
            {showScrollButton && (
                <button onClick={scrollToBottom} className="absolute bottom-24 left-1/2 -translate-x-1/2 p-2 rounded-full bg-gray-800 hover:bg-gray-600 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                </button>
            )}
        </div>

        <div className="p-4 border-t border-gray-600 bg-gray-700 w-full max-w-4xl mx-auto">
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleGenerate(); } }}
              placeholder={conversationStage === 'awaiting_financials_confirmation' ? (language === 'Russian' ? "Введите 'да' для продолжения..." : "Type 'yes' to continue...") : (language === 'Russian' ? "Например, кофейня в центре города" : "e.g., A subscription box for eco-friendly dog toys")}
              className="w-full p-4 pr-16 rounded-lg bg-gray-800 text-gray-200 border border-gray-600 focus:ring-indigo-500 focus:border-indigo-500 focus:shadow-lg transition-shadow duration-200 resize-none overflow-hidden"
              rows={1}
              disabled={isLoading || (conversationStage === 'gathering_financials' && activeConversationId)}
            />
            <div className="absolute bottom-3 right-3 flex items-center">
                {messages.some(m => m.isPlan && !m.isTemplate) && (
                    <>
                        <button onClick={handleSwotAnalysis} className="mr-2 bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-3 rounded-lg transition-colors text-sm">SWOT</button>
                        <button onClick={handleExportPDF} className="mr-2 bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-3 rounded-lg transition-colors text-sm">PDF</button>
                    </>
                )}
                <button
                  onClick={() => handleGenerate()}
                  disabled={isLoading || (conversationStage === 'gathering_financials' && activeConversationId)}
                  className="flex items-center justify-center w-10 h-10 rounded-full bg-indigo-500 hover:bg-indigo-600 disabled:bg-gray-400 text-white"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" /></svg>
                </button>
            </div>
          </div>
        </div>
      </div>
      {/* ADDED: Custom scrollbar styles */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: rgba(107, 114, 128, 0.5);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: rgba(107, 114, 128, 0.8);
        }
      `}</style>
    </div>
  );
};

export default DashboardPage;

