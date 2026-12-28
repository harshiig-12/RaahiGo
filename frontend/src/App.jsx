
import app from "./firebase/firebase";

function App() {
  return (
    <div>
      <h1>RaahiGo</h1>
      <p>Firebase Project: {app.options.projectId}</p>
      <p>Firebase initialized successfully!</p>
    </div>
  );
}

export default App;
