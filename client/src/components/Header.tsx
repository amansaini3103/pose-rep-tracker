import styles from "../css modules/Header.module.css";

const Header = () => {
  return (
    <header className={styles.title_container}>
      <a href="/" className={styles.title} aria-label="Exercise home">
        Exerc<span className={styles.title_ai}>AI</span>se
      </a>
      <nav className={styles.links}>
        <a href="/exercise" className={styles.nav_cta}>
          Start a workout <span aria-hidden="true">↗</span>
        </a>
      </nav>
    </header>
  );
};

export default Header;
