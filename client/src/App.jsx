import { useEffect, useState } from "react"; 

function App(){
    const [message, setMessage] = useState("Loading")

    useEffect(() => {
        fetch("/api/health")
        .then((res) => res.json())
        .then((data) => setMessage(data.message))
        .catch(() => setMessage("Could not reach server"));
    }, []);

    return (
        <div style={{ padding: 40, fontFamily: "sans-serif" }}>
            <h1>BreadGetter</h1>
            <p>{message}</p>
        </div>
    );
}

export default App;
